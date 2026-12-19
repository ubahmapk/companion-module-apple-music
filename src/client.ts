import {
	SseParser,
	type BridgeInfo,
	type CommandResult,
	type Health,
	type PlayerState,
	type PlaylistRef,
	type ReadReply,
	type SearchHit,
	type SseEvent,
	type UpdateStatus,
} from './protocol.js'

/** Why the bridge cannot be used right now. */
export type LinkProblem =
	| { kind: 'unreachable'; message: string }
	| { kind: 'lost'; message: string }
	| { kind: 'refused'; message: string }
	| { kind: 'rejected'; message: string }
	| { kind: 'api'; message: string }
	| { kind: 'replaced'; message: string }

export class LinkError extends Error {
	constructor(readonly problem: LinkProblem) {
		super(problem.message)
	}
}

export interface ClientOptions {
	host: string
	port: number
	/** No data for this long means the link is dead. The bridge sends a heartbeat every 2 s. */
	heartbeatTimeoutMs?: number
	/** Waits between reconnect attempts; the last value repeats. */
	backoffMs?: number[]
	requestTimeoutMs?: number
	/** The bridge's own worst case for a command is about 38 s. */
	commandTimeoutMs?: number
	/** How long to wait for the result of a command the bridge queued: its 60 s expiry plus the longest run. */
	queuedTimeoutMs?: number
}

export interface ClientEvents {
	connecting(): void
	info(info: BridgeInfo): void
	health(health: Health): void
	state(state: PlayerState | null): void
	update(status: UpdateStatus): void
	/** How many commands are waiting in the bridge's queue. */
	queue(waiting: number): void
	down(problem: LinkProblem): void
	log(level: 'debug' | 'info' | 'warn' | 'error', message: string): void
}

const HEADERS = { 'X-Music-Bridge': '1' }

function describe(error: unknown): string {
	if (error instanceof Error) {
		const cause = error.cause instanceof Error ? `: ${error.cause.message}` : ''
		return `${error.message}${cause}`
	}
	return String(error)
}

async function sleep(ms: number, signal: AbortSignal): Promise<void> {
	return new Promise((resolve) => {
		const timer = setTimeout(done, ms)
		function done(): void {
			clearTimeout(timer)
			signal.removeEventListener('abort', done)
			resolve()
		}
		signal.addEventListener('abort', done, { once: true })
	})
}

export class BridgeClient {
	readonly #opts: Required<ClientOptions>
	readonly #cb: ClientEvents
	readonly #abort = new AbortController()
	#stopped = false
	#seq = 0
	/** Commands the bridge queued, by id, waiting for their command_result event. */
	readonly #waiting = new Map<string, (r: CommandResult) => void>()
	features: string[] = []

	constructor(opts: ClientOptions, cb: ClientEvents) {
		this.#opts = {
			heartbeatTimeoutMs: 6000,
			backoffMs: [1000, 2000, 5000, 10000],
			requestTimeoutMs: 5000,
			commandTimeoutMs: 40000,
			queuedTimeoutMs: 90000,
			...opts,
		}
		this.#cb = cb
	}

	get #base(): string {
		const host =
			this.#opts.host.includes(':') && !this.#opts.host.startsWith('[') ? `[${this.#opts.host}]` : this.#opts.host
		return `http://${host}:${this.#opts.port}`
	}

	/** Starts connecting. Returns at once. */
	start(): void {
		void this.#loop()
	}

	/** Stops everything, including requests in flight. */
	stop(): void {
		this.#stopped = true
		this.#abort.abort()
		this.#failWaiting('unreachable', 'Disconnected from the bridge while the command was waiting')
	}

	/** Ends every wait for a queued command's result: the stream that would carry it is gone. */
	#failWaiting(code: string, message: string): void {
		for (const [id, resolve] of [...this.#waiting]) resolve({ id, ok: false, error_code: code, message })
		this.#waiting.clear()
	}

	async #loop(): Promise<void> {
		let attempt = 0
		let quickEnds = 0
		while (!this.#stopped) {
			this.#cb.connecting()
			try {
				const info = await this.#getJson<BridgeInfo>('/v1/info')
				if (info.api !== 1) {
					throw new LinkError({
						kind: 'api',
						message: `The bridge speaks API ${String(info.api)}; this module needs API 1`,
					})
				}
				this.features = info.features ?? []
				this.#cb.info(info)

				const started = Date.now()
				const gotData = await this.#stream().finally(() => {
					this.#failWaiting('unreachable', 'Lost the connection to the bridge while the command was waiting')
				})
				if (gotData) attempt = 0
				quickEnds = Date.now() - started < 5000 ? quickEnds + 1 : 0
				this.#cb.down(
					quickEnds >= 2
						? {
								kind: 'replaced',
								message:
									'The bridge keeps closing the connection; another controller using this address may be taking it over',
							}
						: { kind: 'lost', message: 'The bridge closed the connection' },
				)
			} catch (e) {
				if (this.#stopped) return
				this.#cb.down(e instanceof LinkError ? e.problem : { kind: 'unreachable', message: describe(e) })
			}
			await sleep(this.#opts.backoffMs[Math.min(attempt++, this.#opts.backoffMs.length - 1)], this.#abort.signal)
		}
	}

	async #problemFrom(res: Response): Promise<LinkError> {
		const body = (await res.json().catch(() => null)) as { error_code?: string; message?: string } | null
		if (res.status === 403 && body?.error_code === 'address_not_allowed') {
			return new LinkError({
				kind: 'refused',
				message: `The bridge refuses this server; it sees the address ${body.message ?? 'unknown'}`,
			})
		}
		return new LinkError({
			kind: 'rejected',
			message: body?.message ?? `The bridge answered HTTP ${String(res.status)}`,
		})
	}

	async #getJson<T>(path: string): Promise<T> {
		const signal = AbortSignal.any([this.#abort.signal, AbortSignal.timeout(this.#opts.requestTimeoutMs)])
		const res = await fetch(this.#base + path, { headers: HEADERS, signal })
		if (!res.ok) throw await this.#problemFrom(res)
		return (await res.json()) as T
	}

	/** Reads the event stream until it ends. Resolves true if it carried any data events. */
	async #stream(): Promise<boolean> {
		const ctl = new AbortController()
		const onStop = (): void => ctl.abort()
		this.#abort.signal.addEventListener('abort', onStop, { once: true })
		let watchdog: ReturnType<typeof setTimeout> | undefined
		let silent = false
		const arm = (): void => {
			clearTimeout(watchdog)
			watchdog = setTimeout(() => {
				silent = true
				ctl.abort()
			}, this.#opts.heartbeatTimeoutMs)
		}
		try {
			arm()
			const res = await fetch(`${this.#base}/v1/events`, { headers: HEADERS, signal: ctl.signal })
			if (!res.ok) throw await this.#problemFrom(res)
			if (!res.body) throw new LinkError({ kind: 'lost', message: 'The bridge sent no event stream' })
			const parser = new SseParser()
			const decoder = new TextDecoder()
			let gotData = false
			for await (const chunk of res.body as unknown as AsyncIterable<Uint8Array>) {
				arm()
				for (const event of parser.push(decoder.decode(chunk, { stream: true }))) {
					if (event.name !== 'heartbeat') gotData = true
					this.#dispatch(event)
				}
			}
			return gotData
		} catch (e) {
			if (silent) {
				const seconds = String(this.#opts.heartbeatTimeoutMs / 1000)
				throw new LinkError({ kind: 'lost', message: `No word from the bridge for ${seconds} s` })
			}
			throw e
		} finally {
			clearTimeout(watchdog)
			this.#abort.signal.removeEventListener('abort', onStop)
			ctl.abort()
		}
	}

	#dispatch(event: SseEvent): void {
		try {
			if (event.name === 'health') this.#cb.health(JSON.parse(event.data) as Health)
			else if (event.name === 'state') this.#cb.state(JSON.parse(event.data) as PlayerState | null)
			else if (event.name === 'update') this.#cb.update(JSON.parse(event.data) as UpdateStatus)
			else if (event.name === 'queue') this.#cb.queue((JSON.parse(event.data) as { waiting: number }).waiting)
			else if (event.name === 'command_result') {
				const r = JSON.parse(event.data) as CommandResult
				if (r.id !== undefined) this.#waiting.get(r.id)?.(r)
			}
		} catch (e) {
			this.#cb.log('warn', `Ignored an unreadable ${event.name} event: ${describe(e)}`)
		}
	}

	/** Reads a list from the bridge. Never throws: a failure is returned with its error_code. */
	async #read<T>(path: string): Promise<ReadReply<T>> {
		const timeout = AbortSignal.timeout(this.#opts.commandTimeoutMs)
		try {
			const res = await fetch(this.#base + path, {
				headers: HEADERS,
				signal: AbortSignal.any([this.#abort.signal, timeout]),
			})
			const body = (await res.json().catch(() => null)) as
				{ ok: true; data: T } | { ok: false; error_code?: string; message?: string } | null
			if (body?.ok === true) return body
			return {
				ok: false,
				error_code: body?.error_code ?? 'bad_reply',
				message: body?.message ?? `The bridge answered HTTP ${String(res.status)}`,
			}
		} catch (e) {
			if (timeout.aborted) return { ok: false, error_code: 'timeout', message: 'The bridge did not answer in time' }
			return { ok: false, error_code: 'unreachable', message: describe(e) }
		}
	}

	/** Every song on this Mac. Only bridges with the `tracks` feature have it. */
	async tracks(refresh: boolean): Promise<ReadReply<SearchHit[]>> {
		return this.#read<SearchHit[]>(refresh ? '/v1/tracks?refresh=true' : '/v1/tracks')
	}

	/** This Mac's playlists. `refresh` makes the bridge re-read Music instead of using its cache. */
	async playlists(refresh: boolean): Promise<ReadReply<PlaylistRef[]>> {
		return this.#read<PlaylistRef[]>(refresh ? '/v1/playlists?refresh=true' : '/v1/playlists')
	}

	/** Songs in the library matching a text. The bridge returns at most 25. */
	async search(query: string): Promise<ReadReply<SearchHit[]>> {
		return this.#read<SearchHit[]>(`/v1/search?q=${encodeURIComponent(query)}`)
	}

	/**
	 * Sends a command and returns its result. Never throws: a failure is returned with its error_code.
	 * If the bridge queues the command, this waits for the result event, up to `queuedTimeoutMs`.
	 * `urgent` asks the bridge to run it ahead of those waiting and to cancel the command now running.
	 */
	async command(
		name: string,
		args: Record<string, unknown> = {},
		opts: { urgent?: boolean; timeoutMs?: number } = {},
	): Promise<CommandResult> {
		const id = String(++this.#seq)
		// Registered before sending, so a result that beats the reply is not missed.
		const result = new Promise<CommandResult>((resolve) => this.#waiting.set(id, resolve))
		// A slow command, a fade, asks for longer; the wait in the queue grows by the same.
		const timeoutMs = Math.max(opts.timeoutMs ?? 0, this.#opts.commandTimeoutMs)
		const extraMs = timeoutMs - this.#opts.commandTimeoutMs
		const timeout = AbortSignal.timeout(timeoutMs)
		try {
			const res = await fetch(`${this.#base}/v1/command`, {
				method: 'POST',
				headers: { ...HEADERS, 'Content-Type': 'application/json' },
				body: JSON.stringify({ id, name, args, ...(opts.urgent ? { urgent: true } : {}) }),
				signal: AbortSignal.any([this.#abort.signal, timeout]),
			})
			const body = (await res.json().catch(() => null)) as CommandResult | null
			if (body?.error_code === 'queued') return await this.#queued(id, result, extraMs)
			this.#waiting.delete(id)
			if (body && typeof body.ok === 'boolean') return body
			return { id, ok: false, error_code: 'bad_reply', message: `The bridge answered HTTP ${String(res.status)}` }
		} catch (e) {
			this.#waiting.delete(id)
			if (timeout.aborted) return { id, ok: false, error_code: 'timeout', message: 'The bridge did not answer in time' }
			return { id, ok: false, error_code: 'unreachable', message: describe(e) }
		}
	}

	/** Waits for the result of a command the bridge queued. */
	async #queued(id: string, result: Promise<CommandResult>, extraMs = 0): Promise<CommandResult> {
		let timer: ReturnType<typeof setTimeout> | undefined
		const late = new Promise<CommandResult>((resolve) => {
			timer = setTimeout(() => {
				resolve({
					id,
					ok: false,
					error_code: 'timeout',
					message: 'The bridge did not report the result in time; the command may still run',
				})
			}, this.#opts.queuedTimeoutMs + extraMs)
		})
		try {
			return await Promise.race([result, late])
		} finally {
			clearTimeout(timer)
			this.#waiting.delete(id)
		}
	}
}

import { InstanceBase, InstanceStatus, type SomeCompanionConfigField } from '@companion-module/base'
import { GetConfigFields, type ModuleConfig } from './config.js'
import { UpdateVariableDefinitions, playerValues, updateValues, type VariablesSchema } from './variables.js'
import { UpgradeScripts } from './upgrades.js'
import { UpdateActions, type ActionsSchema } from './actions.js'
import { UpdateFeedbacks, type FeedbacksSchema } from './feedbacks.js'
import { UpdatePresets } from './presets.js'
import { BridgeClient, type LinkProblem } from './client.js'
import type { Health, PlayerState, PlaylistRef, ReadReply, RepeatMode, SearchHit, ShuffleMode } from './protocol.js'
import { pickSong, project, resolvePlaylist, samePlaylists, songChoices, type Choice, type Timing } from './state.js'
import { describeFailure, FAILURE_HOLD_MS, type FailureWording } from './failure.js'
import { GUARDED_ACTIONS, InFlight, SKIP_ACTIONS } from './inflight.js'
import { fetchLatestRelease, isNewer, type Release } from './update.js'
import { RemoteUpdate } from './remote-update.js'
import { isUrgent } from './urgent.js'

export type ModuleSchema = {
	config: ModuleConfig
	secrets: undefined
	actions: ActionsSchema
	feedbacks: FeedbacksSchema
	variables: VariablesSchema
}

export { UpgradeScripts }

/** Companion gives an action 5 s; stay under it, and let the request carry on after. */
const ACTION_BUDGET_MS = 4500
/** Playing a song by title searches first; give up before sending if that took this long. */
const SONG_DEADLINE_MS = 90_000
/** A fade answers when it has finished, up to 30 s plus the bridge's own margin. */
const FADE_TIMEOUT_MS = 60_000
/** A crossfade answers within its seconds plus the bridge's own 25 s, with 10 s to spare. */
const CROSSFADE_EXTRA_MS = 35_000
const READ_BACKOFF_MS = [1000, 2000, 5000, 10000, 10000]
/** How often to ask GitHub for the newest bridge. */
const UPDATE_CHECK_EVERY_MS = 24 * 60 * 60 * 1000
/** A reconnecting bridge never causes a second automatic check sooner than this. */
const UPDATE_CHECK_MIN_GAP_MS = 60 * 60 * 1000
/** Reasons a read can succeed on a later try. */
const RETRYABLE = new Set(['canceled', 'busy', 'timeout', 'not_running'])

type Outcome = { ok: true } | { ok: false; code: string; message: string }

const fail = (code: string, message: string): Outcome => ({ ok: false, code, message })

export default class ModuleInstance extends InstanceBase<ModuleSchema> {
	config!: ModuleConfig // Set in init()
	playerState: PlayerState | null = null
	/** This Mac's playlists; undefined until first read. */
	playlists: PlaylistRef[] | undefined
	/** The songs on this Mac, ready for a dropdown; undefined until first read. */
	songChoices: Choice[] | undefined
	controlDisabled = false

	#songGeneration = 0
	#client: BridgeClient | undefined
	#health: Health | undefined
	#healthOk = false
	#hadProblem = false
	#stateAt = 0
	#pendingVolume: number | undefined
	#loadGeneration = 0
	#life = new AbortController()
	#ticker: ReturnType<typeof setInterval> | undefined
	#published: Partial<VariablesSchema> = {}
	#failure: { action: string } | undefined
	#inflight = new InFlight(() => {
		this.checkFeedbacks('action_pending')
	})
	#failureTimer: ReturnType<typeof setTimeout> | undefined
	#remoteUpdate = new RemoteUpdate({
		changed: () => {
			this.#publish('event')
		},
		failed: (message) => {
			this.#record('update_bridge', fail('update_failed', message))
		},
	})
	#bridgeVersion: string | undefined
	#latest: Release | undefined
	#lastUpdateCheck = 0
	#updateTimer: ReturnType<typeof setInterval> | undefined
	#updateLife = new AbortController()

	constructor(internal: unknown) {
		super(internal)
	}

	async init(config: ModuleConfig): Promise<void> {
		this.config = config
		this.UpdateAll()
		this.#ticker = setInterval(() => {
			this.#publish('tick')
		}, 1000)
		this.#updateTimer = setInterval(() => {
			void this.#checkForUpdate(false)
		}, UPDATE_CHECK_EVERY_MS)
		this.#connect()
	}

	async destroy(): Promise<void> {
		clearInterval(this.#ticker)
		clearInterval(this.#updateTimer)
		this.#updateLife.abort()
		clearTimeout(this.#failureTimer)
		this.#inflight.stop()
		this.#remoteUpdate.reset()
		this.#life.abort()
		this.#loadGeneration++
		this.#songGeneration++
		this.#client?.stop()
		this.#client = undefined
	}

	async configUpdated(config: ModuleConfig): Promise<void> {
		const sameLink = config.host === this.config.host && config.port === this.config.port
		const wasChecking = this.#checkingEnabled()
		this.config = config
		if (this.#checkingEnabled() !== wasChecking) {
			if (this.#checkingEnabled()) void this.#checkForUpdate(false)
			else this.#latest = undefined
		}
		if (sameLink) {
			// Only the default playlist (or the update check) changed: keep the connection and the playlist list.
			this.#publish('event')
			this.checkAllFeedbacks()
			return
		}
		this.playlists = undefined
		this.songChoices = undefined
		this.#remoteUpdate.reset()
		this.UpdateAll()
		this.#connect()
	}

	getConfigFields(): SomeCompanionConfigField[] {
		return GetConfigFields(this.playlists)
	}

	UpdateAll(): void {
		UpdateActions(this)
		UpdateFeedbacks(this)
		UpdatePresets(this)
		UpdateVariableDefinitions(this)
		this.#published = {}
		this.#failure = undefined
		clearTimeout(this.#failureTimer)
		this.setVariableValues({ control: 'unknown', last_result: '', last_error: '', failure_text: '', queue_waiting: 0 })
		this.#publish('event')
	}

	hasFeature(name: string): boolean {
		return this.#client?.features.includes(name) ?? false
	}

	/** Where the song is now, counting time since the last report. */
	timing(): Timing {
		return project(this.playerState, this.#stateAt, Date.now())
	}

	// ---- connection and status ----

	#connect(): void {
		this.#client?.stop()
		this.#life.abort()
		this.#life = new AbortController()
		this.#loadGeneration++
		this.#songGeneration++
		this.playerState = null
		this.#health = undefined
		this.#healthOk = false
		this.#hadProblem = false
		this.#bridgeVersion = undefined
		this.controlDisabled = false
		this.#pendingVolume = undefined
		this.setVariableValues({ queue_waiting: 0 })
		this.#publish('event')

		const host = (this.config.host ?? '').trim()
		if (host === '' || !Number.isInteger(this.config.port) || this.config.port < 1 || this.config.port > 65535) {
			this.updateStatus(InstanceStatus.BadConfig, 'Enter the Mac address and the bridge port')
			return
		}

		this.#client = new BridgeClient(
			{ host, port: this.config.port },
			{
				connecting: () => {
					// Keep showing the last problem between retries instead of flashing "Connecting".
					if (!this.#hadProblem) this.updateStatus(InstanceStatus.Connecting)
				},
				info: (info) => {
					this.log('info', `Connected to apple-music-bridge ${info.version}`)
					this.#bridgeVersion = info.version
					this.#remoteUpdate.connected(info.version)
					this.#publish('event')
					void this.#checkForUpdate(false)
					UpdateActions(this) // the options depend on what this bridge can do
					UpdateFeedbacks(this)
					void this.#loadPlaylists(false)
					void this.#loadSongs(false)
				},
				health: (h) => {
					const wasOk = this.#healthOk
					this.#health = h
					this.#healthOk = h.ok
					this.#applyHealth()
					if (h.ok && !wasOk) {
						// Music may have just been opened
						void this.#loadPlaylists(false)
						if (this.songChoices === undefined) void this.#loadSongs(false)
					}
				},
				state: (s) => {
					this.#applyState(s)
				},
				queue: (waiting) => {
					this.setVariableValues({ queue_waiting: waiting })
				},
				update: (u) => {
					this.#remoteUpdate.event(u)
				},
				down: (p) => {
					this.#linkDown(p)
				},
				log: (level, message) => {
					this.log(level, message)
				},
			},
		)
		this.#client.start()
	}

	#linkDown(p: LinkProblem): void {
		this.#hadProblem = true
		this.setVariableValues({ queue_waiting: 0 }) // a restarted bridge starts with an empty queue
		this.#healthOk = false
		this.#health = undefined
		this.controlDisabled = false
		this.#pendingVolume = undefined
		this.playerState = null
		this.#publish('event')
		const bad = p.kind === 'api' || p.kind === 'refused' || p.kind === 'rejected'
		this.updateStatus(bad ? InstanceStatus.BadConfig : InstanceStatus.ConnectionFailure, p.message)
	}

	#applyHealth(): void {
		const h = this.#health
		if (!h) return
		this.controlDisabled = !h.control
		this.#hadProblem = false
		if (!h.ok && !h.error_code) {
			// The bridge has not polled Music yet.
			this.updateStatus(InstanceStatus.Connecting)
		} else if (!h.ok && h.error_code === 'permission_denied') {
			this.updateStatus(
				InstanceStatus.InsufficientPermissions,
				h.message ?? 'macOS has not allowed the bridge to control Music',
			)
		} else if (!h.ok && h.error_code === 'not_running') {
			this.updateStatus(InstanceStatus.UnknownWarning, 'Music is not running on that Mac')
		} else if (!h.ok) {
			this.updateStatus(
				InstanceStatus.UnknownWarning,
				`${h.error_code ?? 'error'}: ${h.message ?? 'Music cannot be controlled'}`,
			)
		} else if (!h.control) {
			this.updateStatus(InstanceStatus.UnknownWarning, 'Remote control is switched off on the Mac')
		} else {
			this.updateStatus(InstanceStatus.Ok)
		}
		this.#publish('event')
	}

	#applyState(s: PlayerState | null): void {
		this.playerState = s
		this.#stateAt = Date.now()
		this.#pendingVolume = undefined
		this.#publish('event')
	}

	/** Pushes only the variables that changed; feedbacks are re-checked when something did. */
	#publish(origin: 'event' | 'tick'): void {
		const t = this.timing()
		const next: Partial<VariablesSchema> = {
			...playerValues(this.playerState, t),
			control: this.#health ? (this.#health.control ? 'on' : 'off') : 'unknown',
			default_playlist: this.defaultPlaylist(),
			...updateValues(this.#bridgeVersion, this.#latest?.version),
			update_status: this.#remoteUpdate.text,
		}
		const changed: Partial<VariablesSchema> = {}
		let timeChanged = false
		for (const key of Object.keys(next) as (keyof VariablesSchema)[]) {
			if (this.#published[key] !== next[key]) {
				;(changed as Record<string, unknown>)[key] = next[key]
				if (key === 'elapsed_seconds' || key === 'remaining_seconds') timeChanged = true
			}
		}
		if (Object.keys(changed).length > 0) {
			this.#published = next
			this.setVariableValues(changed)
		}
		if (origin === 'event') this.checkAllFeedbacks()
		else if (timeChanged) this.checkFeedbacks('remaining_under', 'elapsed_at_least')
	}

	// ---- playlists ----

	#setPlaylists(list: PlaylistRef[]): void {
		if (samePlaylists(this.playlists, list)) return
		this.playlists = list
		UpdateActions(this)
		UpdateFeedbacks(this)
		UpdatePresets(this)
		this.checkAllFeedbacks()
	}

	async #wait(ms: number): Promise<void> {
		const signal = this.#life.signal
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

	/** Reads the playlists. A newer load replaces this one. */
	async #loadPlaylists(refresh: boolean): Promise<Outcome> {
		const generation = ++this.#loadGeneration
		return this.#load(
			'playlists',
			async (client) => client.playlists(refresh),
			(list) => {
				this.#setPlaylists(list)
			},
			() => generation === this.#loadGeneration,
		)
	}

	/** Reads the songs on the Mac, if the bridge can list them. A newer load replaces this one. */
	async #loadSongs(refresh: boolean): Promise<Outcome> {
		if (!this.hasFeature('tracks')) return fail('bridge_too_old', 'This bridge is too old to list songs; update it')
		const generation = ++this.#songGeneration
		return this.#load(
			'songs',
			async (client) => client.tracks(refresh),
			(list) => {
				this.#setSongs(list)
			},
			() => generation === this.#songGeneration,
		)
	}

	#setSongs(list: SearchHit[]): void {
		const next = songChoices(list)
		const old = this.songChoices
		// Rebuilding thousands of choices is costly, so skip it when nothing changed.
		if (old?.length === next.length && next.every((c, i) => c.id === old[i].id && c.label === old[i].label)) return
		this.songChoices = next
		UpdateActions(this)
		UpdateFeedbacks(this)
		this.checkAllFeedbacks()
	}

	/** Reads a list from the bridge, retrying while it says to try again later. */
	async #load<T>(
		what: string,
		read: (client: BridgeClient) => Promise<ReadReply<T>>,
		apply: (data: T) => void,
		current: () => boolean,
	): Promise<Outcome> {
		const client = this.#client
		if (!client) return fail('unreachable', 'Not connected to the bridge')
		for (let attempt = 0; ; attempt++) {
			const r = await read(client)
			if (!current() || client !== this.#client) return fail('canceled', 'Replaced by a newer request')
			if (r.ok) {
				apply(r.data)
				return { ok: true }
			}
			if (!RETRYABLE.has(r.error_code) || attempt >= READ_BACKOFF_MS.length) {
				this.log('warn', `Could not read the ${what}: ${r.message}`)
				return fail(r.error_code, r.message)
			}
			await this.#wait(READ_BACKOFF_MS[attempt])
			if (!current()) return fail('canceled', 'Replaced by a newer request')
		}
	}

	// ---- actions ----

	/** Whether the last action failed a moment ago; `any` matches every action. Read by the feedback. */
	failedRecently(action: string): boolean {
		return this.#failure !== undefined && (action === 'any' || action === this.#failure.action)
	}

	/** Whether the action has been running long enough to show as working. Read by the feedback. */
	pendingFor(action: string): boolean {
		return this.#inflight.pending(action)
	}

	#clearFailure(): void {
		clearTimeout(this.#failureTimer)
		if (this.#failure === undefined) return
		this.#failure = undefined
		this.setVariableValues({ failure_text: '' })
		this.checkFeedbacks('action_failed')
	}

	/** Records the outcome where the admin can see it: variables, the button feedback, and the log. */
	#record(label: string, o: Outcome): FailureWording | undefined {
		if (o.ok) {
			this.setVariableValues({ last_result: 'ok', last_error: '' })
			this.#clearFailure()
			return undefined
		}
		const words = describeFailure(label, o.code, o.message, this.playerState)
		this.log('warn', `${label} failed (${o.code}): ${words.long}`)
		this.setVariableValues({ last_result: o.code, last_error: words.long })
		if (o.code === 'canceled') return words // replaced by a newer request: nothing for the admin to see
		clearTimeout(this.#failureTimer)
		this.#failure = { action: label }
		this.setVariableValues({ failure_text: words.short })
		this.checkFeedbacks('action_failed')
		this.#failureTimer = setTimeout(() => {
			this.#clearFailure()
		}, FAILURE_HOLD_MS)
		return words
	}

	/**
	 * Runs an action's work. The callback waits up to the budget, then returns while the work carries
	 * on. Every outcome is recorded; a failure inside the budget also throws so Companion shows it.
	 */
	async #perform(label: string, work: () => Promise<Outcome>): Promise<void> {
		if (!this.#client) throw new Error('Not connected to the bridge')
		if (!this.#inflight.begin(label, GUARDED_ACTIONS.has(label), SKIP_ACTIONS.includes(label) ? SKIP_ACTIONS : [])) {
			this.log('info', `${label} ignored: the last press is still being handled`)
			return
		}
		const done = work()
			.catch((e: unknown): Outcome => fail('internal', e instanceof Error ? e.message : String(e)))
			.then((o) => ({ o, words: this.#record(label, o) }))
			.finally(() => {
				this.#inflight.end(label)
			})
		let timer: ReturnType<typeof setTimeout> | undefined
		try {
			const early = await Promise.race([
				done,
				new Promise<undefined>((resolve) => {
					timer = setTimeout(() => {
						resolve(undefined)
					}, ACTION_BUDGET_MS)
				}),
			])
			if (early && !early.o.ok) throw new Error(early.words?.long ?? early.o.message)
		} finally {
			clearTimeout(timer)
		}
	}

	async #command(
		name: string,
		args: Record<string, unknown> = {},
		opts: { timeoutMs?: number; neverUrgent?: boolean } = {},
	): Promise<Outcome> {
		const client = this.#client
		if (!client) return fail('unreachable', 'Not connected to the bridge')
		const urgent = isUrgent() && opts.neverUrgent !== true
		if (urgent && !this.hasFeature('queue')) {
			return fail('bridge_too_old', 'This bridge is too old for urgent commands; update it')
		}
		const r = await client.command(name, args, { urgent, timeoutMs: opts.timeoutMs })
		if (r.state) this.#applyState(r.state) // the reply carries the new state
		if (r.ok) return { ok: true }
		return fail(r.error_code ?? 'error', r.message ?? r.error_code ?? 'unknown error')
	}

	/** Drops the commands waiting in the bridge. The one running finishes. */
	async clearQueue(): Promise<void> {
		return this.#perform('queue_clear', async () => {
			if (!this.hasFeature('queue'))
				return fail('bridge_too_old', 'This bridge is too old to clear its queue; update it')
			return this.#command('queue_clear')
		})
	}

	async sendSimple(name: string): Promise<void> {
		return this.#perform(name, async () => this.#command(name))
	}

	/** Mutes or unmutes: the bridge sets the volume to 0, or back to the level from before. */
	async setMute(want: 'mute' | 'unmute' | 'toggle'): Promise<void> {
		return this.#perform('mute', async () => {
			if (!this.hasFeature('mute')) return fail('bridge_too_old', 'This bridge is too old to Mute; update it')
			const on = want === 'toggle' ? !(this.playerState?.muted ?? this.playerState?.volume === 0) : want === 'mute'
			return this.#command(on ? 'mute' : 'unmute')
		})
	}

	async setShuffle(want: 'on' | 'off' | 'toggle'): Promise<void> {
		return this.#perform('shuffle', async () => {
			if (!this.hasFeature('shuffle')) return fail('bridge_too_old', 'This bridge is too old to set Shuffle; update it')
			const now = this.playerState?.shuffle
			if (want === 'toggle' && now === undefined) return fail('error', 'Shuffle is not known yet; try again')
			return this.#command('shuffle', { on: want === 'toggle' ? !now : want === 'on' })
		})
	}

	async setShuffleMode(mode: ShuffleMode): Promise<void> {
		return this.#perform('shuffle', async () => {
			if (!this.hasFeature('shuffle')) return fail('bridge_too_old', 'This bridge is too old to set Shuffle; update it')
			return this.#command('shuffle_mode', { mode })
		})
	}

	async setRepeat(mode: RepeatMode): Promise<void> {
		return this.#perform('repeat', async () => {
			if (!this.hasFeature('repeat')) return fail('bridge_too_old', 'This bridge is too old to set Repeat; update it')
			return this.#command('repeat', { mode })
		})
	}

	/** Stops playback and unloads the track. Older bridges called this `stop`, so ask first. */
	async clear(): Promise<void> {
		return this.#perform('clear', async () => {
			if (!this.hasFeature('clear')) return fail('bridge_too_old', 'This bridge is too old to Clear; update it')
			return this.#command('clear')
		})
	}

	/**
	 * Fades the volume to 0 over `seconds`, stops the song, and the bridge puts the volume back. The
	 * bridge answers when it is done, so this waits longer than other commands, and a second press
	 * while one runs is ignored. A fade is never urgent: Pause and Clear must always be able to cancel it.
	 */
	async fadeOut(seconds: number): Promise<void> {
		return this.#perform('fade_out', async () => {
			if (!this.hasFeature('fade')) return fail('bridge_too_old', 'This bridge is too old to Fade out; update it')
			return this.#command('fade_out', { seconds }, { timeoutMs: FADE_TIMEOUT_MS, neverUrgent: true })
		})
	}

	async setVolume(level: number): Promise<void> {
		return this.#perform('volume', async () => this.#command('volume', { level }))
	}

	/** Steps from the last known volume, or from the pending target when presses come quickly. */
	async stepVolume(delta: number): Promise<void> {
		const base = this.#pendingVolume ?? this.playerState?.volume
		if (base === undefined) return Promise.reject(new Error('The volume is not known yet'))
		const target = Math.min(100, Math.max(0, Math.round(base + delta)))
		this.#pendingVolume = target
		return this.#perform('volume', async () => {
			const o = await this.#command('volume', { level: target })
			if (this.#pendingVolume === target) this.#pendingVolume = undefined
			return o
		})
	}

	async seek(seconds: number): Promise<void> {
		return this.#perform('seek', async () => this.#command('seek', { seconds }))
	}

	async playPlaylist(name: string): Promise<void> {
		return this.#perform('play_playlist', async () => {
			const r = resolvePlaylist(this.playlists, name)
			if (!r.ok) return fail('not_found', r.message)
			return this.#command('play_playlist', { id: r.id })
		})
	}

	/** The default playlist set on this connection, or an empty string. */
	defaultPlaylist(): string {
		return (this.config?.default_playlist ?? '').trim()
	}

	async playDefaultPlaylist(): Promise<void> {
		return this.#perform('play_default_playlist', async () => {
			const name = this.defaultPlaylist()
			if (name === '') {
				return fail(
					'no_default',
					'No default playlist is set on this connection. Set one in the connection settings or with "Set default playlist".',
				)
			}
			const r = resolvePlaylist(this.playlists, name)
			if (!r.ok) return fail('not_found', r.message)
			return this.#command('play_playlist', { id: r.id })
		})
	}

	/** Saves the default playlist into this connection's settings. An empty name clears it. */
	async setDefaultPlaylist(name: string): Promise<void> {
		return this.#perform('set_default_playlist', async () => {
			const wanted = name.trim()
			if (wanted !== '' && this.playlists) {
				const r = resolvePlaylist(this.playlists, wanted)
				if (!r.ok) return fail('not_found', r.message)
			}
			this.config = { ...this.config, default_playlist: wanted }
			this.saveConfig(this.config)
			this.#publish('event')
			this.checkAllFeedbacks()
			return { ok: true }
		})
	}

	async refreshSongs(): Promise<void> {
		return this.#perform('refresh_songs', async () => this.#loadSongs(true))
	}

	async playSong(o: { song?: string; title: string; artist: string; id: string; once: boolean }): Promise<void> {
		return this.#perform('play_song', async () => {
			const client = this.#client
			if (!client) return fail('unreachable', 'Not connected to the bridge')
			if (o.once && !this.hasFeature('play_track_once')) {
				return fail('bad_args', 'This bridge is too old to play one song and stop; update it')
			}
			const song = await this.#songId(client, o)
			if (!song.ok) return song.failure
			return this.#command('play_track', o.once ? { id: song.id, once: true } : { id: song.id })
		})
	}

	/** A song's id: the one given, or found by title and artist. Gives up if the search took too long. */
	async #songId(
		client: BridgeClient,
		o: { song?: string; title: string; artist: string; id: string },
	): Promise<{ ok: true; id: string } | { ok: false; failure: Outcome }> {
		const started = Date.now()
		// A song picked from the list wins. Buttons saved before the list existed have none.
		let id = (o.song ?? '').trim() || o.id.trim()
		if (id === '') {
			if (o.title.trim() === '') return { ok: false, failure: fail('bad_args', 'No song title or id given') }
			let found = await client.search(o.title.trim())
			if (!found.ok && found.error_code === 'canceled') found = await client.search(o.title.trim())
			if (!found.ok) return { ok: false, failure: fail(found.error_code, found.message) }
			const pick = pickSong(found.data, o.title, o.artist)
			if (!pick.ok) return { ok: false, failure: fail('not_found', pick.message) }
			id = pick.id
		}
		if (Date.now() - started > SONG_DEADLINE_MS) {
			return { ok: false, failure: fail('timeout', 'Searching took too long, so the song was not played') }
		}
		return { ok: true, id }
	}

	/**
	 * Crossfades to the next song, a song, or a playlist. The bridge answers when it is done, so this
	 * waits `seconds` plus 35 s. It is never urgent, so Pause and Clear can always cancel it, and
	 * it shares a guard with Next and Previous.
	 */
	async crossfade(o: {
		seconds: number
		target: 'next' | 'song' | 'playlist'
		playlist: string
		song?: string
		title: string
		artist: string
		id: string
	}): Promise<void> {
		return this.#perform('crossfade', async () => {
			const client = this.#client
			if (!client) return fail('unreachable', 'Not connected to the bridge')
			if (!this.hasFeature('crossfade')) return fail('bridge_too_old', 'This bridge is too old to Crossfade; update it')
			const args: Record<string, unknown> = { seconds: o.seconds }
			if (o.target === 'song') {
				const song = await this.#songId(client, o)
				if (!song.ok) return song.failure
				args.track = song.id
			} else if (o.target === 'playlist') {
				const r = resolvePlaylist(this.playlists, o.playlist)
				if (!r.ok) return fail('not_found', r.message)
				args.playlist = r.id
			}
			return this.#command('crossfade', args, { timeoutMs: o.seconds * 1000 + CROSSFADE_EXTRA_MS, neverUrgent: true })
		})
	}

	async refreshPlaylists(): Promise<void> {
		return this.#perform('refresh_playlists', async () => this.#loadPlaylists(true))
	}

	// ---- bridge updates ----

	get updateArmed(): boolean {
		return this.#remoteUpdate.armed
	}

	get updating(): boolean {
		return this.#remoteUpdate.updating
	}

	/** The "Install the newest bridge" button. The first press only arms it. */
	async updateBridge(): Promise<void> {
		const press = this.#remoteUpdate.press()
		if (press !== 'send') return
		return this.#perform('update_bridge', async () => {
			const client = this.#client
			if (!client) return fail('unreachable', 'Not connected to the bridge')
			if (!this.hasFeature('remote_update')) {
				return fail('bridge_too_old', 'This bridge is too old to be updated from Companion; update it by hand once')
			}
			const r = await client.command('update')
			if (!r.ok) return fail(r.error_code ?? 'error', r.message ?? r.error_code ?? 'unknown error')
			this.#remoteUpdate.accepted(r.version ?? '')
			return { ok: true }
		})
	}

	#checkingEnabled(): boolean {
		return this.config?.check_updates !== false
	}

	/** Whether GitHub's newest release is newer than the bridge on that Mac. Read by the feedback. */
	bridgeUpdateAvailable(): boolean {
		return (
			this.#bridgeVersion !== undefined &&
			this.#latest !== undefined &&
			isNewer(this.#latest.version, this.#bridgeVersion)
		)
	}

	/** The "Check for a newer bridge now" action: asks right away, even when the daily check is off. */
	async checkBridgeUpdate(): Promise<void> {
		const error = await this.#checkForUpdate(true)
		if (error) throw new Error(error)
	}

	/**
	 * Asks GitHub for the newest release. A daily or reconnect check is skipped when checking is switched
	 * off, or when one was made less than an hour ago. Returns a plain message when the question failed.
	 */
	async #checkForUpdate(manual: boolean): Promise<string | undefined> {
		if (!manual && (!this.#checkingEnabled() || Date.now() - this.#lastUpdateCheck < UPDATE_CHECK_MIN_GAP_MS)) {
			return undefined
		}
		this.#lastUpdateCheck = Date.now()
		try {
			this.#latest = await fetchLatestRelease(this.#updateLife.signal)
			if (this.bridgeUpdateAvailable()) {
				this.log(
					'info',
					`A newer bridge is available: ${this.#latest?.version ?? ''} (this Mac has ${this.#bridgeVersion ?? ''})`,
				)
			}
			this.#publish('event')
			return undefined
		} catch (e) {
			if (this.#updateLife.signal.aborted) return undefined
			const reason = e instanceof Error ? e.message : String(e)
			this.log('warn', `Could not check for a newer bridge: ${reason}`)
			return `Could not check for a newer bridge: ${reason}`
		}
	}
}

/* eslint-disable n/no-unpublished-import -- tests run only in development */
import { createServer, type Server, type ServerResponse } from 'node:http'
import type { AddressInfo } from 'node:net'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { BridgeClient, type LinkProblem } from './client.js'
import type { BridgeInfo, Health, PlayerState } from './protocol.js'

interface Fake {
	server: Server
	port: number
	streams: ServerResponse[]
	headers: (string | undefined)[]
	commands: { id: string; name: string; urgent?: boolean }[]
}

async function fakeBridge(info: Partial<BridgeInfo> = {}): Promise<Fake> {
	const fake = {
		streams: [] as ServerResponse[],
		headers: [] as (string | undefined)[],
		commands: [] as Fake['commands'],
	} as Fake
	fake.server = createServer((req, res) => {
		fake.headers.push(req.headers['x-music-bridge'] as string | undefined)
		if (req.url === '/v1/info') {
			res.setHeader('Content-Type', 'application/json')
			res.end(JSON.stringify({ ok: true, version: 't', api: 1, ...info }))
		} else if (req.url === '/v1/events') {
			res.writeHead(200, { 'Content-Type': 'text/event-stream' })
			fake.streams.push(res)
		} else if (req.url?.startsWith('/v1/playlists')) {
			res.setHeader('Content-Type', 'application/json')
			const refresh = req.url.includes('refresh=true')
			res.end(JSON.stringify({ ok: true, data: [{ id: '00000000000000B1', name: refresh ? 'Fresh' : 'Cached' }] }))
		} else if (req.url?.startsWith('/v1/search')) {
			res.setHeader('Content-Type', 'application/json')
			const q = new URL(req.url, 'http://x').searchParams.get('q')
			if (q === 'busy') {
				res.statusCode = 409
				res.end(JSON.stringify({ ok: false, error_code: 'busy', message: 'try again' }))
			} else {
				res.end(JSON.stringify({ ok: true, data: [{ id: '00000000000000A1', name: q, artist: 'A', album: 'B' }] }))
			}
		} else if (req.url === '/v1/command') {
			let body = ''
			req.on('data', (c: Buffer) => (body += c.toString()))
			req.on('end', () => {
				const cmd = JSON.parse(body) as { id: string; name: string; urgent?: boolean }
				res.setHeader('Content-Type', 'application/json')
				fake.commands.push(cmd)
				if (cmd.name === 'queued' || cmd.name === 'never') {
					res.end(JSON.stringify({ id: cmd.id, ok: false, error_code: 'queued', position: 1, waiting: 1 }))
					if (cmd.name === 'queued') {
						setTimeout(() => {
							for (const st of fake.streams) st.write(sse('command_result', { id: cmd.id, ok: true }))
						}, 30)
					}
					return
				}
				res.statusCode = cmd.name === 'bad' ? 404 : 200
				res.end(
					JSON.stringify(
						cmd.name === 'bad'
							? { id: cmd.id, ok: false, error_code: 'not_found', message: 'nope' }
							: { id: cmd.id, ok: true },
					),
				)
			})
		}
	})
	await new Promise<void>((r) => fake.server.listen(0, '127.0.0.1', r))
	fake.port = (fake.server.address() as AddressInfo).port
	return fake
}

const state: PlayerState = { state: 'playing', volume: 30, position: 1, track: null, playlist: null }

function sse(name: string, data: unknown): string {
	return `event: ${name}\ndata: ${JSON.stringify(data)}\n\n`
}

async function waitFor<T>(register: (done: (v: T) => void) => void): Promise<T> {
	return new Promise((resolve) => register(resolve))
}

let open: { fake: Fake; client?: BridgeClient }[] = []
afterEach(async () => {
	for (const o of open) {
		o.client?.stop()
		o.fake.streams.forEach((s) => s.destroy())
		await new Promise<void>((r) => o.fake.server.close(() => r()))
	}
	open = []
})

const noop = {
	connecting: () => undefined,
	info: () => undefined,
	health: () => undefined,
	state: () => undefined,
	update: () => undefined,
	queue: () => undefined,
	down: () => undefined,
	log: () => undefined,
}

describe('BridgeClient', () => {
	it('connects, sends the header, and delivers health and state', async () => {
		const fake = await fakeBridge({ features: ['play_track_once'] })
		const entry: (typeof open)[number] = { fake }
		open.push(entry)
		const got = waitFor<{ h: Health; s: PlayerState | null }>((done) => {
			let h: Health | undefined
			entry.client = new BridgeClient(
				{ host: '127.0.0.1', port: fake.port },
				{
					...noop,
					health: (x) => (h = x),
					state: (s) => h && done({ h, s }),
				},
			)
			entry.client.start()
			const poll = setInterval(() => {
				if (fake.streams[0]) {
					clearInterval(poll)
					fake.streams[0].write(sse('health', { ok: true, control: true }) + sse('state', state))
				}
			}, 10)
		})
		const { h, s } = await got
		expect(h.ok).toBe(true)
		expect(s?.state).toBe('playing')
		expect(entry.client?.features).toEqual(['play_track_once'])
		expect(fake.headers.every((x) => x === '1')).toBe(true)
	})

	it('reports the link lost when the bridge goes silent', async () => {
		const fake = await fakeBridge()
		const entry: (typeof open)[number] = { fake }
		open.push(entry)
		const problem = await waitFor<LinkProblem>((done) => {
			entry.client = new BridgeClient(
				{ host: '127.0.0.1', port: fake.port, heartbeatTimeoutMs: 150 },
				{ ...noop, down: done },
			)
			entry.client.start()
		})
		expect(problem.kind).toBe('lost')
		expect(problem.message).toMatch(/No word/)
	})

	it('rejects a bridge with a different API version', async () => {
		const fake = await fakeBridge({ api: 2 })
		const entry: (typeof open)[number] = { fake }
		open.push(entry)
		const problem = await waitFor<LinkProblem>((done) => {
			entry.client = new BridgeClient({ host: '127.0.0.1', port: fake.port }, { ...noop, down: done })
			entry.client.start()
		})
		expect(problem.kind).toBe('api')
	})

	it('reports unreachable when nothing is listening', async () => {
		const fake = await fakeBridge()
		const entry: (typeof open)[number] = { fake }
		open.push(entry)
		const port = fake.port
		await new Promise<void>((r) => fake.server.close(() => r()))
		fake.server = createServer()
		const problem = await waitFor<LinkProblem>((done) => {
			entry.client = new BridgeClient({ host: '127.0.0.1', port }, { ...noop, down: done })
			entry.client.start()
		})
		expect(problem.kind).toBe('unreachable')
		fake.server.close()
	})

	it('returns command results, including failures, without throwing', async () => {
		const fake = await fakeBridge()
		const entry: (typeof open)[number] = { fake }
		open.push(entry)
		entry.client = new BridgeClient({ host: '127.0.0.1', port: fake.port }, noop)
		expect((await entry.client.command('play')).ok).toBe(true)
		const failed = await entry.client.command('bad')
		expect(failed).toMatchObject({ ok: false, error_code: 'not_found' })
	})

	it('reads playlists, asking the bridge to refresh only when told to', async () => {
		const fake = await fakeBridge()
		const entry: (typeof open)[number] = { fake }
		open.push(entry)
		entry.client = new BridgeClient({ host: '127.0.0.1', port: fake.port }, noop)
		expect(await entry.client.playlists(false)).toEqual({
			ok: true,
			data: [{ id: '00000000000000B1', name: 'Cached' }],
		})
		expect(await entry.client.playlists(true)).toEqual({ ok: true, data: [{ id: '00000000000000B1', name: 'Fresh' }] })
	})

	it('searches with the text encoded, and returns failures with their code', async () => {
		const fake = await fakeBridge()
		const entry: (typeof open)[number] = { fake }
		open.push(entry)
		entry.client = new BridgeClient({ host: '127.0.0.1', port: fake.port }, noop)
		const hit = await entry.client.search('Rock & Roll #1')
		expect(hit).toMatchObject({ ok: true, data: [{ name: 'Rock & Roll #1' }] })
		expect(await entry.client.search('busy')).toMatchObject({ ok: false, error_code: 'busy' })
	})

	it('reports a failed read when nothing is listening', async () => {
		const fake = await fakeBridge()
		const entry: (typeof open)[number] = { fake }
		open.push(entry)
		const port = fake.port
		await new Promise<void>((r) => fake.server.close(() => r()))
		fake.server = createServer()
		entry.client = new BridgeClient({ host: '127.0.0.1', port }, noop)
		expect(await entry.client.playlists(false)).toMatchObject({ ok: false, error_code: 'unreachable' })
		fake.server.close()
	})

	it('reports a command timeout', async () => {
		const fake = await fakeBridge()
		const entry: (typeof open)[number] = { fake }
		open.push(entry)
		fake.server.removeAllListeners('request')
		fake.server.on('request', () => undefined)
		entry.client = new BridgeClient({ host: '127.0.0.1', port: fake.port, commandTimeoutMs: 100 }, noop)
		expect(await entry.client.command('play')).toMatchObject({ ok: false, error_code: 'timeout' })
	})

	it('waits for the result of a command the bridge queued', async () => {
		const fake = await fakeBridge()
		const entry: (typeof open)[number] = { fake }
		open.push(entry)
		entry.client = new BridgeClient({ host: '127.0.0.1', port: fake.port }, noop)
		entry.client.start()
		await vi.waitFor(() => expect(fake.streams.length).toBe(1))
		const r = await entry.client.command('queued', {}, { urgent: true })
		expect(r).toMatchObject({ ok: true })
		expect(fake.commands.at(-1)?.urgent).toBe(true)
		await entry.client.command('bad')
		expect(fake.commands.at(-1)?.urgent).toBeUndefined()
	})

	it('lets a slow command ask for a longer timeout than the others', async () => {
		const fake = await fakeBridge()
		const entry: (typeof open)[number] = { fake }
		open.push(entry)
		fake.server.removeAllListeners('request')
		fake.server.on('request', (req, res) => {
			if (req.url !== '/v1/command') {
				res.end('{}')
				return
			}
			setTimeout(() => res.end(JSON.stringify({ id: '1', ok: true })), 300)
		})
		entry.client = new BridgeClient({ host: '127.0.0.1', port: fake.port, commandTimeoutMs: 100 }, noop)
		expect(await entry.client.command('play')).toMatchObject({ ok: false, error_code: 'timeout' })
		expect(await entry.client.command('fade_out', { seconds: 1 }, { timeoutMs: 2000 })).toMatchObject({ ok: true })
	})

	it('gives a queued slow command the extra time too', async () => {
		const fake = await fakeBridge()
		const entry: (typeof open)[number] = { fake }
		open.push(entry)
		entry.client = new BridgeClient(
			{ host: '127.0.0.1', port: fake.port, commandTimeoutMs: 100, queuedTimeoutMs: 100 },
			noop,
		)
		entry.client.start()
		await vi.waitFor(() => expect(fake.streams.length).toBe(1))
		// 'queued' answers its result after 30 ms; 'never' never does. The first fits in 100 ms either way;
		// the second must wait the extra 400 ms before giving up.
		const t0 = Date.now()
		expect(await entry.client.command('never', {}, { timeoutMs: 500 })).toMatchObject({ error_code: 'timeout' })
		expect(Date.now() - t0).toBeGreaterThanOrEqual(450)
	})

	it('gives up on a queued command whose result never arrives', async () => {
		const fake = await fakeBridge()
		const entry: (typeof open)[number] = { fake }
		open.push(entry)
		entry.client = new BridgeClient({ host: '127.0.0.1', port: fake.port, queuedTimeoutMs: 100 }, noop)
		entry.client.start()
		await vi.waitFor(() => expect(fake.streams.length).toBe(1))
		expect(await entry.client.command('never')).toMatchObject({ ok: false, error_code: 'timeout' })
	})

	it('stops waiting for a queued command when the stream is lost', async () => {
		const fake = await fakeBridge()
		const entry: (typeof open)[number] = { fake }
		open.push(entry)
		entry.client = new BridgeClient({ host: '127.0.0.1', port: fake.port }, noop)
		entry.client.start()
		await vi.waitFor(() => expect(fake.streams.length).toBe(1))
		const pending = entry.client.command('never')
		await vi.waitFor(() => expect(fake.commands.some((c) => c.name === 'never')).toBe(true))
		fake.streams[0].destroy()
		expect(await pending).toMatchObject({ ok: false, error_code: 'unreachable' })
	})

	it('reports how many commands are waiting', async () => {
		const fake = await fakeBridge()
		const entry: (typeof open)[number] = { fake }
		open.push(entry)
		const seen: number[] = []
		entry.client = new BridgeClient({ host: '127.0.0.1', port: fake.port }, { ...noop, queue: (n) => seen.push(n) })
		entry.client.start()
		await vi.waitFor(() => expect(fake.streams.length).toBe(1))
		fake.streams[0].write(sse('queue', { waiting: 2 }) + sse('queue', { waiting: 0 }))
		await vi.waitFor(() => expect(seen).toEqual([2, 0]))
	})
})

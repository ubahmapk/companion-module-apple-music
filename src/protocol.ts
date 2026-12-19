// The messages exchanged with apple-music-bridge (API 1).

export interface Track {
	id: string
	name: string
	artist: string
	album: string
	duration?: number
}

export interface PlaylistRef {
	id: string
	name: string
}

export type ShuffleMode = 'songs' | 'albums' | 'groupings'
export type RepeatMode = 'off' | 'one' | 'all'

export interface PlayerState {
	state: 'playing' | 'paused' | 'stopped'
	volume: number
	/** True when the volume is 0. Bridges that predate mute leave it out. */
	muted?: boolean
	/** Settings of all of Music. Bridges that predate them leave them out. */
	shuffle?: boolean
	shuffle_mode?: ShuffleMode
	repeat?: RepeatMode
	position: number
	track: Track | null
	playlist: PlaylistRef | null
}

export interface Health {
	ok: boolean
	control: boolean
	error_code?: string
	message?: string
}

export interface CommandResult {
	id?: string
	ok: boolean
	error_code?: string
	message?: string
	state?: PlayerState | null
	/** The release an accepted `update` command is installing. */
	version?: string
	/** On a `queued` answer: the command's place among those waiting, and how many are waiting. */
	position?: number
	waiting?: number
}

/** How an update asked for from Companion is going. */
export interface UpdateStatus {
	stage: 'installing' | 'restarting' | 'updated' | 'failed'
	version: string
	message?: string
}

export interface BridgeInfo {
	ok: boolean
	version: string
	api: number
	features?: string[]
}

/** A song as returned by search and by the song list. */
export type SearchHit = Omit<Track, 'duration'>

export type ReadReply<T> = { ok: true; data: T } | { ok: false; error_code: string; message: string }

export interface SseEvent {
	name: string
	data: string
}

/** Reads a server-sent event stream that arrives in arbitrary chunks. */
export class SseParser {
	#buffer = ''

	push(chunk: string): SseEvent[] {
		this.#buffer += chunk.replaceAll('\r\n', '\n')
		const events: SseEvent[] = []
		let end: number
		while ((end = this.#buffer.indexOf('\n\n')) !== -1) {
			const block = this.#buffer.slice(0, end)
			this.#buffer = this.#buffer.slice(end + 2)
			let name = 'message'
			const data: string[] = []
			for (const line of block.split('\n')) {
				if (line.startsWith(':')) continue
				const colon = line.indexOf(':')
				const field = colon === -1 ? line : line.slice(0, colon)
				const value = colon === -1 ? '' : line.slice(colon + 1).replace(/^ /, '')
				if (field === 'event') name = value
				else if (field === 'data') data.push(value)
			}
			if (data.length > 0 || name !== 'message') events.push({ name, data: data.join('\n') })
		}
		return events
	}
}

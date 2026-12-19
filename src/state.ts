import type { PlayerState, PlaylistRef, SearchHit } from './protocol.js'

/** The bridge silently cuts search results at this many. */
export const SEARCH_LIMIT = 25

const PERSISTENT_ID = /^[0-9A-F]{16}$/

/** Seconds as m:ss, or an empty string when unknown. */
export function clock(seconds: number | undefined): string {
	if (seconds === undefined || !Number.isFinite(seconds)) return ''
	const whole = Math.max(0, Math.round(seconds))
	return `${String(Math.floor(whole / 60))}:${String(whole % 60).padStart(2, '0')}`
}

export interface Timing {
	/** Whole seconds played, or undefined when nothing is loaded. */
	elapsed: number | undefined
	/** Whole seconds left, rounded up, or undefined when the length is unknown. */
	remaining: number | undefined
	duration: number | undefined
}

/**
 * Where the song is now. The bridge reports the position at the moment it read
 * it; while playing, time since then is added, never going past the song's end.
 */
export function project(state: PlayerState | null, receivedAt: number, now: number): Timing {
	const duration = state?.track?.duration
	if (!state?.track) return { elapsed: undefined, remaining: undefined, duration: undefined }
	let elapsed = state.position
	if (state.state === 'playing') elapsed += Math.max(0, now - receivedAt) / 1000
	if (duration !== undefined) elapsed = Math.min(elapsed, duration)
	elapsed = Math.max(0, elapsed)
	return {
		elapsed: Math.floor(elapsed),
		remaining: duration === undefined ? undefined : Math.max(0, Math.ceil(duration - elapsed)),
		duration,
	}
}

export type Resolved = { ok: true; id: string } | { ok: false; message: string }

/**
 * Finds a playlist by name on this Mac. A 16-character persistent id is also
 * accepted. A name that is missing or shared by several playlists is refused,
 * because guessing would play the wrong thing.
 */
export function resolvePlaylist(list: PlaylistRef[] | undefined, wanted: string): Resolved {
	const w = wanted.trim()
	if (w === '') return { ok: false, message: 'No playlist chosen' }
	if (PERSISTENT_ID.test(w)) return { ok: true, id: w }
	if (!list) return { ok: false, message: 'The playlist list has not been loaded yet' }
	const matches = list.filter((p) => p.name === w)
	if (matches.length === 1) return { ok: true, id: matches[0].id }
	if (matches.length === 0) return { ok: false, message: `No playlist named "${w}" on this Mac` }
	return {
		ok: false,
		message: `${String(matches.length)} playlists are named "${w}"; rename one in Music, or use a playlist id`,
	}
}

/**
 * Picks the one song that matches a title (and artist, if given) from search
 * results. At the search limit the bridge may have hidden other matches, so
 * nothing is chosen and the operator is asked for an id.
 */
export function pickSong(hits: SearchHit[], title: string, artist: string): Resolved {
	const t = title.trim()
	const a = artist.trim()
	if (t === '') return { ok: false, message: 'No song title given' }
	if (hits.length >= SEARCH_LIMIT) {
		return {
			ok: false,
			message: `"${t}" matches too many songs to be sure; give the artist or use the song's id`,
		}
	}
	const same = (x: string, y: string): boolean => x.trim().toLowerCase() === y.trim().toLowerCase()
	const matches = hits.filter((h) => same(h.name, t) && (a === '' || same(h.artist, a)))
	const label = a === '' ? `"${t}"` : `"${t}" by ${a}`
	if (matches.length === 1) return { ok: true, id: matches[0].id }
	if (matches.length === 0) return { ok: false, message: `No song ${label} in this Mac's library` }
	return { ok: false, message: `${String(matches.length)} songs match ${label}; give the artist or use the song's id` }
}

export interface Choice {
	id: string
	label: string
}

/** Playlist names for a dropdown: each name once, duplicates marked as ambiguous. */
export function playlistChoices(list: PlaylistRef[]): Choice[] {
	const counts = new Map<string, number>()
	for (const p of list) counts.set(p.name, (counts.get(p.name) ?? 0) + 1)
	return [...counts].map(([name, n]) => ({
		id: name,
		label: n === 1 ? name : `${name} (ambiguous: ${String(n)} playlists)`,
	}))
}

/**
 * Dropdown entries for the songs on the Mac, in title order. The album, and then part of the id,
 * is added only where needed to tell two songs apart.
 */
export function songChoices(all: SearchHit[]): Choice[] {
	// A song with no title cannot be recognised in a list.
	const list = all.filter((t) => t.name.trim() !== '')
	const count = (labels: string[]): Map<string, number> => {
		const seen = new Map<string, number>()
		for (const l of labels) seen.set(l, (seen.get(l) ?? 0) + 1)
		return seen
	}
	const short = list.map((t) => (t.artist === '' ? t.name : `${t.name} - ${t.artist}`))
	const shortCounts = count(short)
	const long = list.map((t, i) => ((shortCounts.get(short[i]) ?? 0) > 1 ? `${short[i]} (${t.album})` : short[i]))
	const longCounts = count(long)
	return list
		.map((t, i) => ({
			id: t.id,
			label: (longCounts.get(long[i]) ?? 0) > 1 ? `${long[i]} [${t.id.slice(-4)}]` : long[i],
		}))
		.sort((a, b) => a.label.localeCompare(b.label))
}

/** True when two playlist lists hold the same ids and names in the same order. */
export function samePlaylists(a: PlaylistRef[] | undefined, b: PlaylistRef[] | undefined): boolean {
	if (!a || !b || a.length !== b.length) return a === b
	return a.every((p, i) => p.id === b[i].id && p.name === b[i].name)
}

/* eslint-disable n/no-unpublished-import -- tests run only in development */
import { describe, expect, it } from 'vitest'
import type { PlayerState, SearchHit } from './protocol.js'
import {
	SEARCH_LIMIT,
	clock,
	pickSong,
	playlistChoices,
	project,
	resolvePlaylist,
	samePlaylists,
	songChoices,
} from './state.js'

const ID_A = '00000000000000A1'
const ID_B = '00000000000000B2'

function playing(position: number, duration = 200, state: PlayerState['state'] = 'playing'): PlayerState {
	return {
		state,
		volume: 30,
		position,
		track: { id: ID_A, name: 'Song', artist: 'Band', album: 'LP', duration },
		playlist: null,
	}
}

describe('clock', () => {
	it('formats seconds', () => {
		expect(clock(0)).toBe('0:00')
		expect(clock(65)).toBe('1:05')
		expect(clock(3599.6)).toBe('60:00')
		expect(clock(undefined)).toBe('')
		expect(clock(Number.NaN)).toBe('')
	})
})

describe('project', () => {
	it('adds the time since the report while playing', () => {
		const t = project(playing(10), 1000, 6500)
		expect(t).toEqual({ elapsed: 15, remaining: 185, duration: 200 })
	})

	it('does not move while paused or stopped', () => {
		expect(project(playing(10, 200, 'paused'), 1000, 9000).elapsed).toBe(10)
		expect(project(playing(10, 200, 'stopped'), 1000, 9000).elapsed).toBe(10)
	})

	it('stops at the end of the song', () => {
		const t = project(playing(195), 0, 60_000)
		expect(t).toEqual({ elapsed: 200, remaining: 0, duration: 200 })
	})

	it('rounds the time left up, so it never shows 0 early', () => {
		expect(project(playing(10.2), 0, 0).remaining).toBe(190)
		expect(project(playing(10.2), 0, 0).elapsed).toBe(10)
	})

	it('has no times when nothing is loaded', () => {
		expect(project(null, 0, 0)).toEqual({ elapsed: undefined, remaining: undefined, duration: undefined })
		expect(project({ ...playing(0), track: null }, 0, 0).elapsed).toBeUndefined()
	})

	it('ignores a clock that went backwards', () => {
		expect(project(playing(10), 5000, 1000).elapsed).toBe(10)
	})
})

describe('resolvePlaylist', () => {
	const list = [
		{ id: ID_A, name: 'Sunday' },
		{ id: ID_B, name: 'Classical' },
		{ id: '00000000000000C3', name: 'Classical' },
	]

	it('finds a playlist by name', () => {
		expect(resolvePlaylist(list, ' Sunday ')).toEqual({ ok: true, id: ID_A })
	})

	it('accepts a persistent id without needing the list', () => {
		expect(resolvePlaylist(undefined, ID_B)).toEqual({ ok: true, id: ID_B })
	})

	it('refuses a name shared by several playlists', () => {
		const r = resolvePlaylist(list, 'Classical')
		expect(r.ok).toBe(false)
		expect(!r.ok && r.message).toMatch(/2 playlists are named "Classical"/)
	})

	it('refuses a missing name, an empty choice and a list not yet loaded', () => {
		expect(resolvePlaylist(list, 'Nope')).toMatchObject({ ok: false })
		expect(resolvePlaylist(list, '  ')).toMatchObject({ ok: false })
		expect(resolvePlaylist(undefined, 'Sunday')).toMatchObject({ ok: false })
	})

	it('matches names exactly, including case', () => {
		expect(resolvePlaylist(list, 'sunday')).toMatchObject({ ok: false })
	})
})

describe('pickSong', () => {
	const hit = (id: string, name: string, artist: string): SearchHit => ({ id, name, artist, album: 'LP' })

	it('picks the single exact title, ignoring case', () => {
		const hits = [hit(ID_A, 'Amazing Grace', 'Choir'), hit(ID_B, 'Amazing Grace (Live)', 'Choir')]
		expect(pickSong(hits, 'amazing grace', '')).toEqual({ ok: true, id: ID_A })
	})

	it('uses the artist to tell two songs apart', () => {
		const hits = [hit(ID_A, 'Amazing Grace', 'Choir'), hit(ID_B, 'Amazing Grace', 'Soloist')]
		expect(pickSong(hits, 'Amazing Grace', '')).toMatchObject({ ok: false })
		expect(pickSong(hits, 'Amazing Grace', 'soloist')).toEqual({ ok: true, id: ID_B })
	})

	it('refuses when nothing matches exactly', () => {
		expect(pickSong([hit(ID_A, 'Amazing Grace (Live)', 'Choir')], 'Amazing Grace', '')).toMatchObject({ ok: false })
		expect(pickSong([], 'Amazing Grace', '')).toMatchObject({ ok: false })
	})

	it('plays nothing at the search limit even with one exact match', () => {
		const hits = Array.from({ length: SEARCH_LIMIT }, (_, i) =>
			hit(`00000000000000${String(10 + i)}`, `Song ${String(i)}`, 'X'),
		)
		hits[3] = hit(ID_A, 'Hope', 'X')
		const r = pickSong(hits, 'Hope', '')
		expect(r.ok).toBe(false)
		expect(!r.ok && r.message).toMatch(/too many songs/)
	})

	it('still picks when one short of the limit', () => {
		const hits = Array.from({ length: SEARCH_LIMIT - 1 }, (_, i) =>
			hit(`00000000000000${String(10 + i)}`, `Song ${String(i)}`, 'X'),
		)
		hits[3] = hit(ID_A, 'Hope', 'X')
		expect(pickSong(hits, 'Hope', '')).toEqual({ ok: true, id: ID_A })
	})

	it('refuses an empty title', () => {
		expect(pickSong([hit(ID_A, 'A', 'B')], '  ', '')).toMatchObject({ ok: false })
	})
})

describe('playlistChoices', () => {
	it('lists each name once and marks duplicates', () => {
		const c = playlistChoices([
			{ id: ID_A, name: 'Sunday' },
			{ id: ID_B, name: 'Classical' },
			{ id: '00000000000000C3', name: 'Classical' },
		])
		expect(c).toEqual([
			{ id: 'Sunday', label: 'Sunday' },
			{ id: 'Classical', label: 'Classical (ambiguous: 2 playlists)' },
		])
	})
})

describe('samePlaylists', () => {
	it('compares ids, names and order', () => {
		const a = [{ id: ID_A, name: 'A' }]
		expect(samePlaylists(a, [{ id: ID_A, name: 'A' }])).toBe(true)
		expect(samePlaylists(a, [{ id: ID_A, name: 'B' }])).toBe(false)
		expect(samePlaylists(a, [])).toBe(false)
		expect(samePlaylists(undefined, undefined)).toBe(true)
		expect(samePlaylists(undefined, [])).toBe(false)
	})
})

describe('songChoices', () => {
	const song = (id: string, name: string, artist = 'A', album = 'One') => ({ id, name, artist, album })

	it('sorts by title and adds the album or id only where two songs would look alike', () => {
		const got = songChoices([
			song('0000000000000004', 'Zed'),
			song('0000000000000001', 'Same', 'A', 'One'),
			song('0000000000000002', 'Same', 'A', 'Two'),
			song('000000000000AAAA', 'Twin'),
			song('000000000000BBBB', 'Twin'),
			song('0000000000000003', 'Bare', ''),
			song('0000000000000005', '  '),
		])
		expect(got.map((c) => c.label)).toEqual([
			'Bare',
			'Same - A (One)',
			'Same - A (Two)',
			'Twin - A (One) [AAAA]',
			'Twin - A (One) [BBBB]',
			'Zed - A',
		])
		expect(got[0].id).toBe('0000000000000003')
	})
})

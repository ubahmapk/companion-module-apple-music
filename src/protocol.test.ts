/* eslint-disable n/no-unpublished-import -- tests run only in development */
import { describe, expect, it } from 'vitest'
import { SseParser } from './protocol.js'
import { playerValues } from './variables.js'

describe('SseParser', () => {
	it('reads events that arrive in pieces', () => {
		const p = new SseParser()
		expect(p.push('event: state\nda')).toEqual([])
		expect(p.push('ta: {"a":1}\n\nevent: heartbeat\ndata: {}\n\n')).toEqual([
			{ name: 'state', data: '{"a":1}' },
			{ name: 'heartbeat', data: '{}' },
		])
	})

	it('handles CRLF, comments and a missing space after the colon', () => {
		const p = new SseParser()
		expect(p.push(': hello\r\nevent:health\r\ndata:{"ok":true}\r\n\r\n')).toEqual([
			{ name: 'health', data: '{"ok":true}' },
		])
	})

	it('joins multi-line data and defaults the name', () => {
		const p = new SseParser()
		expect(p.push('data: a\ndata: b\n\n')).toEqual([{ name: 'message', data: 'a\nb' }])
	})

	it('keeps an unfinished event until it is complete', () => {
		const p = new SseParser()
		expect(p.push('event: state\ndata: 1\n')).toEqual([])
		expect(p.push('\n')).toEqual([{ name: 'state', data: '1' }])
	})
})

describe('muted variable', () => {
	const none = { duration: undefined, elapsed: undefined, remaining: undefined }
	const state = (volume: number, muted?: boolean) =>
		({ state: 'paused', volume, muted, position: 0, track: null, playlist: null }) as const
	it('follows the bridge, falls back to volume 0, and is unknown without a state', () => {
		expect(playerValues(state(0, true), none).muted).toBe('yes')
		expect(playerValues(state(30, false), none).muted).toBe('no')
		expect(playerValues(state(0), none).muted).toBe('yes')
		expect(playerValues(state(30), none).muted).toBe('no')
		expect(playerValues(null, none).muted).toBe('unknown')
	})
})

describe('playerValues', () => {
	it('is blank and unknown when there is no state', () => {
		const none = { elapsed: undefined, remaining: undefined, duration: undefined }
		expect(playerValues(null, none)).toMatchObject({ state: 'unknown', track: '', duration: '', remaining: '' })
	})

	it('formats the times as minutes and seconds', () => {
		const state = {
			state: 'playing',
			volume: 34,
			position: 10,
			track: { id: 'x', name: 'Song', artist: 'Band', album: 'LP', duration: 245.4 },
			playlist: { id: 'y', name: 'Set' },
		} as const
		const v = playerValues(state, { elapsed: 10, remaining: 236, duration: 245.4 })
		expect(v).toMatchObject({
			state: 'playing',
			track: 'Song',
			playlist: 'Set',
			volume: 34,
			duration: '4:05',
			duration_seconds: 245,
			elapsed: '0:10',
			elapsed_seconds: 10,
			remaining: '3:56',
			remaining_seconds: 236,
		})
	})
})

describe('shuffle and repeat variables', () => {
	const none = { duration: undefined, elapsed: undefined, remaining: undefined }
	const base = { state: 'paused', volume: 30, position: 0, track: null, playlist: null } as const
	it('show what the bridge reports', () => {
		const v = playerValues({ ...base, shuffle: false, shuffle_mode: 'albums', repeat: 'one' }, none)
		expect([v.shuffle, v.shuffle_mode, v.repeat]).toEqual(['off', 'albums', 'one'])
	})
	it('are unknown with an older bridge', () => {
		const v = playerValues(base, none)
		expect([v.shuffle, v.shuffle_mode, v.repeat]).toEqual(['unknown', 'unknown', 'unknown'])
	})
})

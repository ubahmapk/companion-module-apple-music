/* eslint-disable n/no-unpublished-import -- tests run only in development */
import { describe, expect, it } from 'vitest'
import { describeFailure, FAILURE_ACTIONS, FAILURE_HOLD_MS } from './failure.js'
import type { PlayerState } from './protocol.js'

const stopped: PlayerState = { state: 'stopped', volume: 34, position: 0, track: null, playlist: null }
const track = { id: 'ABCDEF0123456789', name: 'Song', artist: 'Band', album: 'LP', duration: 200 }
const paused: PlayerState = { ...stopped, state: 'paused', track }

describe('describeFailure', () => {
	it('says there is nothing to play when Play changes nothing and Music has no track', () => {
		const w = describeFailure(
			'play',
			'not_confirmed',
			'Music accepted the command but its state does not match',
			stopped,
		)
		expect(w.short).toBe('Nothing\nto play')
		expect(w.long).toMatch(/Nothing to play/)
	})

	it('says the same for Play or pause on a stopped Music', () => {
		expect(describeFailure('toggle', 'not_confirmed', 'x', stopped).short).toBe('Nothing\nto play')
	})

	it('does not claim nothing is loaded when a track is loaded, or when the state is unknown', () => {
		expect(describeFailure('play', 'not_confirmed', 'x', paused).short).toBe('No\neffect')
		expect(describeFailure('play', 'not_confirmed', 'x', null).short).toBe('No\neffect')
	})

	it('says there may be no song before when Previous starts no other song', () => {
		const words = describeFailure('previous', 'not_confirmed', 'x', null)
		expect(words.short).toBe('No\neffect')
		expect(words.long).toContain('no song before')
	})

	it('says nothing is loaded for Next and Previous on a Music with no track', () => {
		for (const action of ['next', 'previous']) {
			const w = describeFailure(action, 'not_confirmed', 'x', stopped)
			expect(w.short, action).toBe('Nothing\nloaded')
			expect(w.long, action).toMatch(/Nothing is loaded/)
		}
	})

	it('does not claim that for other actions, or when a track is loaded', () => {
		expect(describeFailure('pause', 'not_confirmed', 'x', stopped).short).toBe('No\neffect')
		expect(describeFailure('next', 'not_confirmed', 'x', paused).short).toBe('No\neffect')
	})

	it('has plain words for each known code, and keeps the bridge text for the rest', () => {
		for (const code of ['not_running', 'permission_denied', 'control_disabled', 'timeout', 'busy', 'unreachable']) {
			const w = describeFailure('pause', code, 'raw bridge text', paused)
			expect(w.short.length, code).toBeGreaterThan(0)
			expect(w.long, code).not.toBe('raw bridge text')
		}
		expect(describeFailure('play_playlist', 'not_found', 'No playlist called X', paused).long).toBe(
			'No playlist called X',
		)
		expect(describeFailure('clear', 'bridge_too_old', 'raw', paused).short).toBe('Update\nbridge')
		expect(describeFailure('pause', 'something_new', 'raw', paused)).toEqual({ short: 'Failed', long: 'raw' })
	})

	it('keeps button text short enough to fit: two lines of 8 characters at most, which fit a button at size 14', () => {
		for (const code of [
			'not_confirmed',
			'not_running',
			'permission_denied',
			'control_disabled',
			'not_found',
			'timeout',
			'busy',
			'unreachable',
			'bridge_too_old',
			'bad_args',
		]) {
			const lines = describeFailure('play', code, 'm', stopped).short.split('\n')
			expect(lines.length, code).toBeLessThanOrEqual(2)
			for (const l of lines) expect(l.length, `${code}: ${l}`).toBeLessThanOrEqual(8)
		}
	})
})

describe('failure feedback choices', () => {
	it('lists every action name the module records, once', () => {
		const ids = FAILURE_ACTIONS.map((a) => a.id)
		expect(new Set(ids).size).toBe(ids.length)
		for (const id of [
			'any',
			'play',
			'pause',
			'clear',
			'toggle',
			'next',
			'previous',
			'open',
			'volume',
			'seek',
			'play_playlist',
			'play_song',
			'refresh_playlists',
		]) {
			expect(ids).toContain(id)
		}
	})

	it('holds a failure long enough to see and short enough to clear before the next press', () => {
		expect(FAILURE_HOLD_MS).toBeGreaterThanOrEqual(2000)
		expect(FAILURE_HOLD_MS).toBeLessThanOrEqual(5000)
	})
})

describe('describeFailure for the queue', () => {
	it.each([
		['queue_full', 'Queue\nfull'],
		['duplicate', 'Already\nwaiting'],
		['expired', 'Waited\ntoo long'],
		['not_playing', 'Not\nplaying'],
	])('%s fits on a button', (code, short) => {
		const w = describeFailure('volume', code, 'x', null)
		expect(w.short).toBe(short)
		expect(w.long).not.toBe('x')
	})
})

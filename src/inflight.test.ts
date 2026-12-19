/* eslint-disable n/no-unpublished-import -- tests run only in development */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { GUARDED_ACTIONS, InFlight, PENDING_DELAY_MS, SKIP_ACTIONS } from './inflight.js'

describe('InFlight', () => {
	beforeEach(() => {
		vi.useFakeTimers()
	})
	afterEach(() => {
		vi.useRealTimers()
	})

	it('shows an action as pending only after the delay, and tells the feedback when it changes', () => {
		const changed = vi.fn()
		const f = new InFlight(changed)
		expect(f.begin('play', true)).toBe(true)
		expect(f.pending('play')).toBe(false)
		vi.advanceTimersByTime(PENDING_DELAY_MS - 1)
		expect(f.pending('play')).toBe(false)
		expect(changed).not.toHaveBeenCalled()
		vi.advanceTimersByTime(1)
		expect(f.pending('play')).toBe(true)
		expect(changed).toHaveBeenCalledTimes(1)
		f.end('play')
		expect(f.pending('play')).toBe(false)
		expect(changed).toHaveBeenCalledTimes(2)
	})

	it('never shows, and never calls back, for an action that finishes in time', () => {
		const changed = vi.fn()
		const f = new InFlight(changed)
		f.begin('next', true)
		vi.advanceTimersByTime(100)
		f.end('next')
		vi.advanceTimersByTime(PENDING_DELAY_MS * 2)
		expect(f.pending('next')).toBe(false)
		expect(changed).not.toHaveBeenCalled()
	})

	it('ignores a second press of a guarded action while the first is running, then allows it again', () => {
		const f = new InFlight(vi.fn())
		expect(f.begin('next', true)).toBe(true)
		expect(f.begin('next', true)).toBe(false)
		f.end('next')
		expect(f.begin('next', true)).toBe(true)
	})

	it('lets an unguarded action overlap itself, and stays pending until the last one ends', () => {
		const changed = vi.fn()
		const f = new InFlight(changed)
		expect(f.begin('volume', false)).toBe(true)
		expect(f.begin('volume', false)).toBe(true)
		vi.advanceTimersByTime(PENDING_DELAY_MS)
		expect(f.pending('volume')).toBe(true)
		f.end('volume')
		expect(f.pending('volume')).toBe(true)
		f.end('volume')
		expect(f.pending('volume')).toBe(false)
	})

	it('keeps actions apart, and any matches all', () => {
		const f = new InFlight(vi.fn())
		f.begin('play', true)
		vi.advanceTimersByTime(PENDING_DELAY_MS)
		expect(f.pending('play')).toBe(true)
		expect(f.pending('pause')).toBe(false)
		expect(f.pending('any')).toBe(true)
		f.end('play')
		expect(f.pending('any')).toBe(false)
	})

	it('stop drops everything and no timer fires afterwards', () => {
		const changed = vi.fn()
		const f = new InFlight(changed)
		f.begin('play', true)
		f.stop()
		vi.advanceTimersByTime(PENDING_DELAY_MS * 2)
		expect(f.pending('any')).toBe(false)
		expect(changed).not.toHaveBeenCalled()
	})

	it('ignores Next and Previous while a crossfade runs, and the other way round', () => {
		const f = new InFlight(vi.fn())
		expect(f.begin('crossfade', true, SKIP_ACTIONS)).toBe(true)
		expect(f.begin('next', true, SKIP_ACTIONS)).toBe(false)
		expect(f.begin('previous', true, SKIP_ACTIONS)).toBe(false)
		expect(f.begin('pause', true)).toBe(true) // pause is never held back
		f.end('crossfade')
		expect(f.begin('next', true, SKIP_ACTIONS)).toBe(true)
		expect(f.begin('crossfade', true, SKIP_ACTIONS)).toBe(false)
	})

	it('guards only the transport actions, never volume or seek', () => {
		for (const a of ['play', 'pause', 'toggle', 'next', 'previous', 'clear', 'fade_out', 'crossfade'])
			expect(GUARDED_ACTIONS.has(a), a).toBe(true)
		for (const a of ['volume', 'seek', 'play_playlist', 'play_song', 'refresh_playlists', 'open']) {
			expect(GUARDED_ACTIONS.has(a), a).toBe(false)
		}
	})
})

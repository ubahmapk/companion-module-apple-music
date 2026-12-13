/* eslint-disable n/no-unpublished-import -- tests run only in development */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ARM_MS, GIVE_UP_MS, MIN_GAP_MS, RemoteUpdate } from './remote-update.js'

describe('RemoteUpdate', () => {
	const failures: string[] = []
	let u: RemoteUpdate

	beforeEach(() => {
		vi.useFakeTimers()
		failures.length = 0
		u = new RemoteUpdate({ changed: () => {}, failed: (m) => failures.push(m) })
	})
	afterEach(() => {
		vi.useRealTimers()
	})

	it('asks only on the second press', () => {
		expect(u.press()).toBe('armed')
		expect(u.armed).toBe(true)
		expect(u.press()).toBe('ignore') // too soon to be a person pressing again
		vi.advanceTimersByTime(MIN_GAP_MS)
		expect(u.press()).toBe('send')
		expect(u.armed).toBe(false)
	})

	it('forgets the first press after a while', () => {
		u.press()
		vi.advanceTimersByTime(ARM_MS)
		expect(u.armed).toBe(false)
		expect(u.press()).toBe('armed')
	})

	it('ignores presses while updating, and is done when the new version connects', () => {
		u.accepted('0.3.0')
		expect(u.press()).toBe('ignore')
		u.connected('0.2.0')
		expect(u.updating).toBe(true)
		u.connected('0.3.0')
		expect(u.updating).toBe(false)
		expect(u.text).toBe('updated to 0.3.0')
	})

	it('reports a rollback, even after the new version had connected', () => {
		u.accepted('0.3.0')
		u.connected('0.3.0')
		u.event({ stage: 'failed', version: '0.3.0', message: 'went back' })
		u.event({ stage: 'failed', version: '0.3.0', message: 'went back' })
		expect(failures).toEqual(['went back'])
		expect(u.updating).toBe(false)
	})

	it('does not report an old failure it never asked about', () => {
		u.event({ stage: 'failed', version: '0.3.0', message: 'old' })
		expect(failures).toEqual([])
		expect(u.text).toBe('failed to install 0.3.0')
	})

	it('gives up on a bridge that never comes back', () => {
		u.accepted('0.3.0')
		vi.advanceTimersByTime(GIVE_UP_MS)
		expect(u.updating).toBe(false)
		expect(failures).toHaveLength(1)
	})
})

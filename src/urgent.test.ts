/* eslint-disable n/no-unpublished-import -- tests run only in development */
import { describe, expect, it } from 'vitest'
import { isUrgent, runUrgent } from './urgent.js'

describe('urgent scope', () => {
	it('is off outside an action', () => {
		expect(isUrgent()).toBe(false)
	})

	it('follows the action through awaits and does not leak into others running at the same time', async () => {
		const seen: boolean[] = []
		const later = async (urgent: boolean): Promise<void> =>
			runUrgent(urgent, async () => {
				await new Promise((r) => setTimeout(r, urgent ? 20 : 5))
				seen.push(isUrgent())
			})
		await Promise.all([later(true), later(false)])
		expect(seen.sort()).toEqual([false, true])
		expect(isUrgent()).toBe(false)
	})
})

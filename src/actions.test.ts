/* eslint-disable n/no-unpublished-import -- tests run only in development */
import { describe, expect, it, vi } from 'vitest'
import { UpdateActions } from './actions.js'
import type ModuleInstance from './main.js'

type Def = {
	options: { id: string; min?: number; max?: number; default?: unknown }[]
	callback: (e: unknown) => Promise<void>
}

function build(features: string[]): { defs: Record<string, Def>; fadeOut: ReturnType<typeof vi.fn> } {
	let defs: Record<string, Def> = {}
	const fadeOut = vi.fn(async () => undefined)
	const self = {
		playlists: [],
		hasFeature: (n: string) => features.includes(n),
		setActionDefinitions: (d: Record<string, Def>) => {
			defs = d
		},
		fadeOut,
	} as unknown as ModuleInstance
	UpdateActions(self)
	return { defs, fadeOut }
}

describe('Fade out action', () => {
	it('takes 1 to 30 seconds, defaulting to 5, and has no Urgent option even on a queueing bridge', () => {
		const { defs } = build(['queue', 'fade'])
		const ids = defs.fade_out.options.map((o) => o.id)
		expect(ids).toEqual(['seconds'])
		expect(defs.fade_out.options[0]).toMatchObject({ min: 1, max: 30, default: 5 })
		expect(defs.play.options.map((o) => o.id)).toContain('urgent') // the others still have it
	})

	it('passes the seconds on', async () => {
		const { defs, fadeOut } = build(['queue', 'fade'])
		await defs.fade_out.callback({ options: { seconds: 12 } })
		expect(fadeOut).toHaveBeenCalledWith(12)
	})
})

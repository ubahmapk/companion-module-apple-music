/* eslint-disable n/no-unpublished-import -- tests run only in development */
import { describe, expect, it, vi } from 'vitest'
import { UpdateActions } from './actions.js'
import type ModuleInstance from './main.js'

type Def = {
	options: { id: string; min?: number; max?: number; default?: unknown }[]
	callback: (e: unknown) => Promise<void>
}

function build(features: string[]): {
	defs: Record<string, Def>
	fadeOut: ReturnType<typeof vi.fn>
	crossfade: ReturnType<typeof vi.fn>
} {
	let defs: Record<string, Def> = {}
	const fadeOut = vi.fn(async () => undefined)
	const crossfade = vi.fn(async () => undefined)
	const self = {
		playlists: [],
		hasFeature: (n: string) => features.includes(n),
		setActionDefinitions: (d: Record<string, Def>) => {
			defs = d
		},
		fadeOut,
		crossfade,
	} as unknown as ModuleInstance
	UpdateActions(self)
	return { defs, fadeOut, crossfade }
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

describe('Crossfade action', () => {
	it('takes 1 to 30 seconds (default 6), has no Urgent option, and shows the song or playlist field only for its target', () => {
		const { defs } = build(['queue', 'crossfade'])
		const opts = defs.crossfade.options as {
			id: string
			min?: number
			max?: number
			default?: unknown
			isVisibleExpression?: string
		}[]
		expect(opts.map((o) => o.id)).toEqual(['seconds', 'target', 'playlist', 'song', 'title', 'artist', 'id'])
		expect(opts[0]).toMatchObject({ min: 1, max: 30, default: 6 })
		expect(opts[1].default).toBe('next')
		expect(opts.find((o) => o.id === 'playlist')?.isVisibleExpression).toContain('playlist')
		for (const id of ['song', 'title', 'artist', 'id']) {
			expect(opts.find((o) => o.id === id)?.isVisibleExpression, id).toContain('song')
		}
	})

	it('passes its options on', async () => {
		const { defs, crossfade } = build(['queue', 'crossfade'])
		const options = { seconds: 8, target: 'playlist', playlist: 'Christmas', title: '', artist: '', id: '' }
		await defs.crossfade.callback({ options })
		expect(crossfade).toHaveBeenCalledWith(options)
	})
})

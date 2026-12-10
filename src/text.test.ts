/* eslint-disable n/no-unpublished-import -- tests run only in development */
import { describe, expect, it } from 'vitest'
import { UpdateActions } from './actions.js'
import { UpdateFeedbacks } from './feedbacks.js'
import type ModuleInstance from './main.js'

type Option = { id: string; type: string; label?: string; tooltip?: string }
type Def = { name: string; description?: string; options: Option[] }

function build(features: boolean): { actions: Record<string, Def>; feedbacks: Record<string, Def> } {
	const out = { actions: {} as Record<string, Def>, feedbacks: {} as Record<string, Def> }
	const self = {
		playlists: [],
		hasFeature: () => features,
		setActionDefinitions: (d: Record<string, Def>) => (out.actions = d),
		setFeedbackDefinitions: (d: Record<string, Def>) => (out.feedbacks = d),
	} as unknown as ModuleInstance
	UpdateActions(self)
	UpdateFeedbacks(self)
	return out
}

describe.each([true, false])('interface text (bridge has optional features: %s)', (features) => {
	const { actions, feedbacks } = build(features)
	const all = [
		...Object.entries(actions).map(([id, d]) => ['action', id, d] as const),
		...Object.entries(feedbacks).map(([id, d]) => ['feedback', id, d] as const),
	]

	it.each(all)('%s %s has a name and a description', (_kind, _id, d) => {
		expect(d.name.trim()).not.toBe('')
		expect((d.description ?? '').trim()).not.toBe('')
	})

	it.each(all.flatMap(([kind, id, d]) => d.options.map((o) => [kind, id, o.id, o] as const)))(
		'%s %s option %s has a label and a tooltip',
		(_kind, _id, _opt, o) => {
			expect((o.label ?? '').trim()).not.toBe('')
			expect((o.tooltip ?? '').trim()).not.toBe('')
		},
	)
})

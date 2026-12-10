/* eslint-disable n/no-unpublished-import -- tests run only in development */
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { UpdateActions } from './actions.js'
import { UpdateFeedbacks } from './feedbacks.js'
import { UpdateVariableDefinitions } from './variables.js'
import type ModuleInstance from './main.js'

const help = readFileSync(new URL('../companion/HELP.md', import.meta.url), 'utf8')
const lower = help.toLowerCase()

type Def = { name: string }

function build(): { actions: Record<string, Def>; feedbacks: Record<string, Def>; variables: Record<string, Def> } {
	const out = {
		actions: {} as Record<string, Def>,
		feedbacks: {} as Record<string, Def>,
		variables: {} as Record<string, Def>,
	}
	const self = {
		playlists: [],
		hasFeature: () => true,
		setActionDefinitions: (d: Record<string, Def>) => (out.actions = d),
		setFeedbackDefinitions: (d: Record<string, Def>) => (out.feedbacks = d),
		setVariableDefinitions: (d: Record<string, Def>) => (out.variables = d),
	} as unknown as ModuleInstance
	UpdateActions(self)
	UpdateFeedbacks(self)
	UpdateVariableDefinitions(self)
	return out
}

/** The name as a person reads it, without a trailing explanation in brackets. */
const base = (name: string): string => name.replace(/\s*\(.*\)\s*$/, '').toLowerCase()

describe('HELP.md names everything the module has', () => {
	const { actions, feedbacks, variables } = build()

	it.each(Object.entries(actions).map(([id, d]) => [id, base(d.name)]))('action %s', (_id, name) => {
		expect(lower).toContain(name)
	})

	it.each(Object.entries(feedbacks).map(([id, d]) => [id, base(d.name)]))('feedback %s', (_id, name) => {
		expect(lower).toContain(name)
	})

	it.each(Object.keys(variables))('variable %s', (id) => {
		expect(help).toContain('`' + id + '`')
	})
})

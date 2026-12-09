/* eslint-disable n/no-unpublished-import -- tests run only in development */
import { describe, expect, it } from 'vitest'
import { FAILURE_ACTIONS } from './failure.js'
import { UpdatePresets } from './presets.js'
import type ModuleInstance from './main.js'

type Feedback = { feedbackId: string; options: Record<string, unknown>; style: Record<string, unknown> }
type Preset = { name: string; style: { text: string }; feedbacks: Feedback[] }

function build(): Record<string, Preset> {
	let built: Record<string, Preset> = {}
	const self = {
		playlists: [],
		setPresetDefinitions: (_structure: unknown, presets: Record<string, Preset>) => {
			built = presets
		},
	} as unknown as ModuleInstance
	UpdatePresets(self)
	return built
}

describe('presets', () => {
	const presets = build()

	it('names the old Stop button Clear but keeps its action, so placed buttons keep working', () => {
		expect(presets.stop.name).toBe('Clear')
		expect(presets.stop.style.text).toBe('Clear')
	})

	it('shows a label on Now playing and Time left while nothing is loaded', () => {
		for (const id of ['now_playing', 'countdown']) {
			const f = presets[id].feedbacks.find((x) => x.feedbackId === 'no_track')
			expect(f, id).toBeDefined()
			expect(String(f?.style.text), id).toMatch(/\S/)
		}
		expect(String(presets.now_playing.feedbacks[0].style.text)).toContain('NOW')
		expect(String(presets.countdown.feedbacks[0].style.text)).toContain('TIME')
	})

	it('puts the red failure feedback last on each button that has it, so it wins over the state colour', () => {
		const known = new Set(FAILURE_ACTIONS.map((a) => a.id))
		for (const id of ['play', 'pause', 'stop', 'next', 'previous', 'volume_up', 'volume_down']) {
			const fb = presets[id].feedbacks
			const last = fb[fb.length - 1]
			expect(last.feedbackId, id).toBe('action_failed')
			expect(known.has(String(last.options.action)), id).toBe(true)
		}
	})
})

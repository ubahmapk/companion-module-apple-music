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

	it('calls the old Stop button Clear', () => {
		expect(presets.clear.name).toBe('Clear')
		expect(presets.clear.style.text).toBe('\u23F9\\nClear')
		expect(presets.stop).toBeUndefined()
	})

	it('puts the standard media symbol above the word on each transport button', () => {
		const expected: Record<string, string> = {
			play: '\u25B6\\nPlay',
			pause: '\u23F8\\nPause',
			clear: '\u23F9\\nClear',
			next: '\u25B6|\\nNext',
			previous: '|\u25C0\\nPrevious',
		}
		for (const [id, text] of Object.entries(expected)) expect(presets[id].style.text, id).toBe(text)
	})

	it('draws the symbol the same size on Previous and Next', () => {
		expect(presets.previous.style.size).toBe(presets.next.style.size)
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
		for (const id of ['play', 'pause', 'clear', 'next', 'previous', 'volume_up', 'volume_down']) {
			const fb = presets[id].feedbacks
			const last = fb[fb.length - 1]
			expect(last.feedbackId, id).toBe('action_failed')
			expect(fb[fb.length - 2].feedbackId, id).toBe('action_pending')
			expect(known.has(String(last.options.action)), id).toBe(true)
		}
	})

	it('has a Play the default playlist button that shows the name and turns green while it plays', () => {
		const d = presets.play_default_playlist
		expect(d.steps[0].down[0].actionId).toBe('play_default_playlist')
		expect(String(d.style.text)).toContain('$(music:default_playlist)')
		expect(d.feedbacks[0].feedbackId).toBe('default_playlist_playing')
		expect(d.feedbacks.map((f) => f.feedbackId).slice(-2)).toEqual(['action_pending', 'action_failed'])
	})

	it('has a Mute button that toggles, turns red when muted, and shows failures', () => {
		const m = presets.mute
		expect(m.steps[0].down[0].actionId).toBe('toggle_mute')
		expect(m.feedbacks[0].feedbackId).toBe('muted')
		expect(m.feedbacks.map((f) => f.feedbackId).slice(-2)).toEqual(['action_pending', 'action_failed'])
	})
})

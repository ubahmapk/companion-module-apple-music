/* eslint-disable n/no-unpublished-import -- tests run only in development */
import { describe, expect, it } from 'vitest'
import { FAILURE_ACTIONS } from './failure.js'
import { UpdatePresets } from './presets.js'
import type ModuleInstance from './main.js'

type Feedback = { feedbackId: string; options: Record<string, unknown>; style: Record<string, unknown> }
type Preset = {
	name: string
	style: { text: string; size?: number | 'auto' }
	steps: { down: { actionId: string; options: Record<string, unknown> }[] }[]
	feedbacks: Feedback[]
}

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

	it('has shuffle and repeat buttons that turn green for the current setting and show failures', () => {
		const expected: [string, string, Record<string, unknown>, string, string][] = [
			['shuffle', 'shuffle', { want: 'toggle' }, 'shuffle_on', 'shuffle'],
			['shuffle_songs', 'shuffle_mode', { mode: 'songs' }, 'shuffle_mode_is', 'shuffle'],
			['shuffle_albums', 'shuffle_mode', { mode: 'albums' }, 'shuffle_mode_is', 'shuffle'],
			['shuffle_groupings', 'shuffle_mode', { mode: 'groupings' }, 'shuffle_mode_is', 'shuffle'],
			['repeat_off', 'repeat', { mode: 'off' }, 'repeat_is', 'repeat'],
			['repeat_one', 'repeat', { mode: 'one' }, 'repeat_is', 'repeat'],
			['repeat_all', 'repeat', { mode: 'all' }, 'repeat_is', 'repeat'],
		]
		for (const [id, actionId, options, feedbackId, label] of expected) {
			const p = presets[id]
			expect(p.steps[0].down[0].actionId, id).toBe(actionId)
			expect(p.steps[0].down[0].options, id).toEqual(options)
			expect(p.feedbacks[0].feedbackId, id).toBe(feedbackId)
			if (options.mode !== undefined) expect(p.feedbacks[0].options.mode, id).toBe(options.mode)
			const last = p.feedbacks.slice(-2)
			expect(
				last.map((f) => f.feedbackId),
				id,
			).toEqual(['action_pending', 'action_failed'])
			expect(last[1].options.action, id).toBe(label)
		}
	})
})

describe('Fade out preset', () => {
	const preset = build().fade_out
	it('fades over 5 seconds, and shows working and failed', () => {
		expect(preset.steps[0].down).toEqual([{ actionId: 'fade_out', options: { seconds: 5 } }])
		expect(preset.feedbacks.map((f) => f.feedbackId)).toEqual(['action_pending', 'action_failed'])
	})
})

describe('Crossfade preset', () => {
	const preset = build().crossfade
	it('goes to the next song over 6 seconds, and shows working and failed', () => {
		expect(preset.steps[0].down[0]).toMatchObject({ actionId: 'crossfade', options: { seconds: 6, target: 'next' } })
		expect(preset.feedbacks.map((f) => f.feedbackId)).toEqual(['action_pending', 'action_failed'])
	})
})

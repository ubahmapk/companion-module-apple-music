import type { CompanionPresetDefinitions, CompanionPresetSection } from '@companion-module/base'
import type ModuleInstance from './main.js'
import type { ModuleSchema } from './main.js'
import { playlistChoices } from './state.js'
import { REPEAT_CHOICES, SHUFFLE_MODE_CHOICES } from './choices.js'

const WHITE = 0xffffff
const BLACK = 0x000000
const GREEN = 0x008800
const YELLOW = 0xcc9900
const RED = 0xcc0000
const GREY = 0x999999
const BLUE = 0x0044aa

/** Blue, "Working…", while this action is still running after a moment. */
const working = (action: string) =>
	({
		feedbackId: 'action_pending',
		options: { action },
		style: { bgcolor: BLUE, color: WHITE, text: 'Working…', size: 14 },
	}) as const

/** Red, with the reason as the button text, for a few seconds after this action fails. */
const failed = (action: string) =>
	({
		feedbackId: 'action_failed',
		options: { action },
		style: { bgcolor: RED, color: WHITE, text: '$(music:failure_text)', size: 14 },
	}) as const

export function UpdatePresets(self: ModuleInstance): void {
	const presets: CompanionPresetDefinitions<ModuleSchema> = {}

	const transport = [
		['play', 'Play', '\u25B6', 'playing', GREEN],
		['pause', 'Pause', '\u23F8', 'paused', YELLOW],
		['clear', 'Clear', '\u23F9', 'stopped', RED],
	] as const
	for (const [id, label, icon, state, colour] of transport) {
		presets[id] = {
			type: 'simple',
			name: label,
			style: { text: `${icon}\\n${label}`, size: 18, color: WHITE, bgcolor: BLACK },
			steps: [{ down: [{ actionId: id, options: {} }], up: [] }],
			feedbacks: [
				{ feedbackId: 'player_state', options: { state }, style: { bgcolor: colour, color: WHITE } },
				working(id),
				failed(id),
			],
		}
	}
	presets.fade_out = {
		type: 'simple',
		name: 'Fade out',
		style: { text: 'Fade out\\n5 s', size: 14, color: WHITE, bgcolor: BLACK },
		steps: [{ down: [{ actionId: 'fade_out', options: { seconds: 5 } }], up: [] }],
		feedbacks: [working('fade_out'), failed('fade_out')],
	}
	presets.crossfade = {
		type: 'simple',
		name: 'Crossfade to the next song',
		style: { text: 'Crossfade\\n6 s', size: 14, color: WHITE, bgcolor: BLACK },
		steps: [
			{
				down: [
					{
						actionId: 'crossfade',
						options: { seconds: 6, target: 'next', playlist: '', song: '', title: '', artist: '', id: '' },
					},
				],
				up: [],
			},
		],
		feedbacks: [working('crossfade'), failed('crossfade')],
	}
	for (const [id, label, icon] of [
		['next', 'Next', '\u25B6|'],
		['previous', 'Previous', '|\u25C0'],
	] as const) {
		presets[id] = {
			type: 'simple',
			name: label,
			style: { text: `${icon}\\n${label}`, size: 14, color: WHITE, bgcolor: BLACK },
			steps: [{ down: [{ actionId: id, options: {} }], up: [] }],
			feedbacks: [working(id), failed(id)],
		}
	}
	presets.volume_up = {
		type: 'simple',
		name: 'Volume up',
		style: { text: 'Vol +\\n$(music:volume)', size: 18, color: WHITE, bgcolor: BLACK },
		steps: [{ down: [{ actionId: 'volume_up', options: { step: 5 } }], up: [] }],
		feedbacks: [working('volume'), failed('volume')],
	}
	presets.volume_down = {
		type: 'simple',
		name: 'Volume down',
		style: { text: 'Vol -\\n$(music:volume)', size: 18, color: WHITE, bgcolor: BLACK },
		steps: [{ down: [{ actionId: 'volume_down', options: { step: 5 } }], up: [] }],
		feedbacks: [working('volume'), failed('volume')],
	}
	presets.mute = {
		type: 'simple',
		name: 'Mute',
		style: { text: 'Mute', size: 14, color: WHITE, bgcolor: BLACK },
		steps: [{ down: [{ actionId: 'toggle_mute', options: {} }], up: [] }],
		feedbacks: [
			{ feedbackId: 'muted', options: {}, style: { bgcolor: RED, color: WHITE, text: 'Unmute', size: 14 } },
			working('mute'),
			failed('mute'),
		],
	}
	const shuffleIds = ['shuffle']
	presets.shuffle = {
		type: 'simple',
		name: 'Shuffle on or off',
		style: { text: 'Shuffle', size: 14, color: WHITE, bgcolor: BLACK },
		steps: [{ down: [{ actionId: 'shuffle', options: { want: 'toggle' } }], up: [] }],
		feedbacks: [
			{ feedbackId: 'shuffle_on', options: {}, style: { bgcolor: GREEN, color: WHITE } },
			working('shuffle'),
			failed('shuffle'),
		],
	}
	for (const { id: mode, label } of SHUFFLE_MODE_CHOICES) {
		const id = `shuffle_${mode}`
		shuffleIds.push(id)
		presets[id] = {
			type: 'simple',
			name: `Shuffle by ${mode}`,
			style: { text: `Shuffle\\n${label}`, size: 'auto', color: WHITE, bgcolor: BLACK },
			steps: [{ down: [{ actionId: 'shuffle_mode', options: { mode } }], up: [] }],
			feedbacks: [
				{ feedbackId: 'shuffle_mode_is', options: { mode }, style: { bgcolor: GREEN, color: WHITE } },
				working('shuffle'),
				failed('shuffle'),
			],
		}
	}
	const repeatIds: string[] = []
	for (const { id: mode, label } of REPEAT_CHOICES) {
		const id = `repeat_${mode}`
		repeatIds.push(id)
		presets[id] = {
			type: 'simple',
			name: `Repeat: ${label}`,
			style: { text: `Repeat\\n${label}`, size: 'auto', color: WHITE, bgcolor: BLACK },
			steps: [{ down: [{ actionId: 'repeat', options: { mode } }], up: [] }],
			feedbacks: [
				{ feedbackId: 'repeat_is', options: { mode }, style: { bgcolor: GREEN, color: WHITE } },
				working('repeat'),
				failed('repeat'),
			],
		}
	}

	presets.play_default_playlist = {
		type: 'simple',
		name: 'Play the default playlist',
		style: { text: 'Default\\n$(music:default_playlist)', size: 'auto', color: WHITE, bgcolor: BLACK },
		steps: [{ down: [{ actionId: 'play_default_playlist', options: {} }], up: [] }],
		feedbacks: [
			{ feedbackId: 'default_playlist_playing', options: {}, style: { bgcolor: GREEN, color: WHITE } },
			working('play_default_playlist'),
			failed('play_default_playlist'),
		],
	}
	presets.now_playing = {
		type: 'simple',
		name: 'Now playing',
		style: { text: '$(music:track)\\n$(music:artist)', size: 'auto', color: WHITE, bgcolor: BLACK },
		steps: [{ down: [], up: [] }],
		feedbacks: [{ feedbackId: 'no_track', options: {}, style: { text: 'NOW\\nPLAYING', size: 14, color: GREY } }],
	}
	presets.countdown = {
		type: 'simple',
		name: 'Time left (red under 10 seconds)',
		style: { text: '$(music:remaining)', size: 'auto', color: WHITE, bgcolor: BLACK },
		steps: [{ down: [], up: [] }],
		feedbacks: [
			{ feedbackId: 'no_track', options: {}, style: { text: 'TIME\\nLEFT', size: 14, color: GREY } },
			{ feedbackId: 'remaining_under', options: { seconds: 10 }, style: { bgcolor: RED, color: WHITE } },
		],
	}

	presets.update_bridge = {
		type: 'simple',
		name: 'Install the newest bridge (press twice)',
		style: { text: 'Update\\nbridge', size: 14, color: WHITE, bgcolor: BLACK },
		steps: [{ down: [{ actionId: 'update_bridge', options: {} }], up: [] }],
		feedbacks: [
			{ feedbackId: 'bridge_update_available', options: {}, style: { bgcolor: YELLOW, color: WHITE } },
			{
				feedbackId: 'bridge_update_armed',
				options: {},
				style: { bgcolor: RED, color: WHITE, text: 'May need\\na visit!\\nPress\\nagain', size: 'auto' },
			},
			{ feedbackId: 'bridge_updating', options: {}, style: { bgcolor: BLUE, color: WHITE, text: 'Updating…' } },
			working('update_bridge'),
			failed('update_bridge'),
		],
	}

	const playlistIds: string[] = []
	for (const [i, c] of playlistChoices(self.playlists ?? []).entries()) {
		if (c.label !== c.id) continue // ambiguous names cannot be played by name
		const id = `playlist_${String(i)}`
		playlistIds.push(id)
		presets[id] = {
			type: 'simple',
			name: `Play ${c.id}`,
			style: { text: c.id, size: 'auto', color: WHITE, bgcolor: BLACK },
			steps: [{ down: [{ actionId: 'play_playlist', options: { playlist: c.id } }], up: [] }],
			feedbacks: [{ feedbackId: 'playlist_is', options: { playlist: c.id }, style: { bgcolor: GREEN, color: WHITE } }],
		}
	}

	const structure: CompanionPresetSection[] = [
		{
			id: 'transport',
			name: 'Transport',
			definitions: [
				{
					id: 'transport_buttons',
					name: 'Transport',
					type: 'simple',
					presets: [
						'play',
						'pause',
						'clear',
						'previous',
						'next',
						'volume_down',
						'volume_up',
						'mute',
						'fade_out',
						'crossfade',
					],
				},
			],
		},
		{
			id: 'status',
			name: 'Now playing',
			definitions: [
				{
					id: 'status_buttons',
					name: 'Now playing and time left',
					type: 'simple',
					presets: ['now_playing', 'countdown'],
				},
			],
		},
	]
	structure.push({
		id: 'shuffle_repeat',
		name: 'Shuffle and repeat',
		description:
			'Settings of all of Music, not of one playlist. A button is green while its setting is the current one.',
		definitions: [
			{ id: 'shuffle_buttons', name: 'Shuffle', type: 'simple', presets: shuffleIds },
			{ id: 'repeat_buttons', name: 'Repeat', type: 'simple', presets: repeatIds },
		],
	})
	structure.push({
		id: 'bridge',
		name: 'Bridge',
		description:
			'Installs the newest bridge on that Mac after two presses. If nobody is at the Mac, it may need a visit afterwards; see the help.',
		definitions: [{ id: 'bridge_buttons', name: 'Bridge', type: 'simple', presets: ['update_bridge'] }],
	})
	structure.push({
		id: 'default_playlist',
		name: 'Default playlist',
		description:
			'Plays the playlist set for this connection, so the same button can mean a different playlist on each Mac.',
		definitions: [
			{ id: 'default_playlist_buttons', name: 'Default playlist', type: 'simple', presets: ['play_default_playlist'] },
		],
	})
	if (playlistIds.length > 0) {
		structure.push({
			id: 'playlists',
			name: 'Playlists',
			description:
				'One button per playlist on this Mac. They use the playlist name, so they also work on another Mac that has a playlist of the same name.',
			definitions: [{ id: 'playlist_buttons', name: 'Playlists', type: 'simple', presets: playlistIds }],
		})
	}

	self.setPresetDefinitions(structure, presets)
}

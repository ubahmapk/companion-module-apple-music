import type { CompanionFeedbackDefinitions } from '@companion-module/base'
import type ModuleInstance from './main.js'
import { FAILURE_ACTIONS } from './failure.js'
import { playlistChoices } from './state.js'

export type FeedbacksSchema = {
	player_state: { type: 'boolean'; options: { state: string } }
	playlist_is: { type: 'boolean'; options: { playlist: string } }
	song_is: { type: 'boolean'; options: { title: string; artist: string; id: string } }
	remaining_under: { type: 'boolean'; options: { seconds: number } }
	elapsed_at_least: { type: 'boolean'; options: { seconds: number } }
	control_disabled: { type: 'boolean'; options: Record<string, never> }
	action_failed: { type: 'boolean'; options: { action: string } }
	action_pending: { type: 'boolean'; options: { action: string } }
	no_track: { type: 'boolean'; options: Record<string, never> }
	muted: { type: 'boolean'; options: Record<string, never> }
	default_playlist_playing: { type: 'boolean'; options: Record<string, never> }
}

const same = (a: string, b: string): boolean => a.trim().toLowerCase() === b.trim().toLowerCase()
const PERSISTENT_ID = /^[0-9A-F]{16}$/

export function UpdateFeedbacks(self: ModuleInstance): void {
	const choices = playlistChoices(self.playlists ?? [])
	const green = { bgcolor: 0x008800, color: 0xffffff }
	const secondsField = {
		id: 'seconds',
		type: 'number',
		label: 'Seconds',
		default: 10,
		min: 0,
		max: 86400,
		asInteger: true,
	} as const

	const defs: CompanionFeedbackDefinitions<FeedbacksSchema> = {
		player_state: {
			name: 'Player is in a state',
			type: 'boolean',
			defaultStyle: green,
			options: [
				{
					id: 'state',
					type: 'dropdown',
					label: 'State',
					default: 'playing',
					choices: [
						{ id: 'playing', label: 'Playing' },
						{ id: 'paused', label: 'Paused' },
						{ id: 'stopped', label: 'Stopped' },
					],
				},
			],
			callback: (f) => self.playerState?.state === f.options.state,
		},
		playlist_is: {
			name: 'Playlist is playing',
			type: 'boolean',
			defaultStyle: green,
			options: [
				{
					id: 'playlist',
					type: 'dropdown',
					label: 'Playlist (by name; a playlist id also works)',
					choices,
					default: choices[0]?.id ?? '',
					allowCustom: true,
				},
			],
			callback: (f) => {
				const p = self.playerState?.playlist
				const want = f.options.playlist.trim()
				if (!p || want === '') return false
				return PERSISTENT_ID.test(want) ? p.id === want : p.name === want
			},
		},
		song_is: {
			name: 'Song is playing',
			type: 'boolean',
			defaultStyle: green,
			options: [
				{ id: 'title', type: 'textinput', label: 'Title (exact)', default: '', useVariables: true },
				{ id: 'artist', type: 'textinput', label: 'Artist (optional)', default: '', useVariables: true },
				{ id: 'id', type: 'textinput', label: 'Song id (optional; used instead)', default: '', useVariables: true },
			],
			callback: (f) => {
				const t = self.playerState?.track
				if (!t) return false
				if (f.options.id.trim() !== '') return t.id === f.options.id.trim()
				if (f.options.title.trim() === '') return false
				return same(t.name, f.options.title) && (f.options.artist.trim() === '' || same(t.artist, f.options.artist))
			},
		},
		remaining_under: {
			name: 'Time left is under (seconds)',
			type: 'boolean',
			defaultStyle: { bgcolor: 0xcc0000, color: 0xffffff },
			options: [secondsField],
			callback: (f) => {
				const r = self.timing().remaining
				return r !== undefined && r < f.options.seconds
			},
		},
		elapsed_at_least: {
			name: 'Time played is at least (seconds)',
			type: 'boolean',
			defaultStyle: green,
			options: [secondsField],
			callback: (f) => {
				const e = self.timing().elapsed
				return e !== undefined && e >= f.options.seconds
			},
		},
		default_playlist_playing: {
			name: 'The default playlist is playing',
			type: 'boolean',
			defaultStyle: green,
			options: [],
			callback: () => {
				const p = self.playerState?.playlist
				const want = self.defaultPlaylist()
				if (!p || want === '') return false
				return PERSISTENT_ID.test(want) ? p.id === want : p.name === want
			},
		},
		muted: {
			name: 'Muted (volume is 0)',
			type: 'boolean',
			defaultStyle: { bgcolor: 0xcc0000, color: 0xffffff },
			options: [],
			callback: () => self.playerState?.muted ?? self.playerState?.volume === 0,
		},
		control_disabled: {
			name: 'Remote control is switched off on the Mac',
			type: 'boolean',
			defaultStyle: { bgcolor: 0xcc6600, color: 0xffffff },
			options: [],
			callback: () => self.controlDisabled,
		},
		no_track: {
			name: 'Nothing is loaded in Music',
			description:
				'True when no song is loaded, or the Mac cannot be reached. The presets use it to show a label on the Now playing and Time left buttons while they would otherwise be blank.',
			type: 'boolean',
			defaultStyle: { color: 0x999999 },
			options: [],
			callback: () => !self.playerState?.track,
		},
		action_pending: {
			name: 'An action is still running',
			description:
				'True while an action has been running for more than a moment, so the person knows the press was received. Quick actions never show it. Put it before "An action just failed" so a failure wins.',
			type: 'boolean',
			defaultStyle: { bgcolor: 0x0044aa, color: 0xffffff, text: 'Working…' },
			options: [
				{
					id: 'action',
					type: 'dropdown',
					label: 'Which action',
					default: 'any',
					choices: FAILURE_ACTIONS,
				},
			],
			callback: (f) => self.pendingFor(f.options.action),
		},
		action_failed: {
			name: 'An action just failed (for about 3 seconds)',
			description:
				"Turns the button red when an action fails, for example Play with nothing loaded. Set the button text to $(<connection name>:failure_text) in this feedback's style to say why.",
			type: 'boolean',
			defaultStyle: { bgcolor: 0xcc0000, color: 0xffffff },
			options: [
				{
					id: 'action',
					type: 'dropdown',
					label: 'Which action',
					default: 'any',
					choices: FAILURE_ACTIONS,
				},
			],
			callback: (f) => self.failedRecently(f.options.action),
		},
	}
	self.setFeedbackDefinitions(defs)
}

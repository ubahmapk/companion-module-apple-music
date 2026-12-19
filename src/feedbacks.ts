import type { CompanionFeedbackDefinitions } from '@companion-module/base'
import type ModuleInstance from './main.js'
import { FAILURE_ACTIONS } from './failure.js'
import { playlistChoices } from './state.js'
import { REPEAT_CHOICES, SHUFFLE_MODE_CHOICES, songOption } from './choices.js'

export type FeedbacksSchema = {
	player_state: { type: 'boolean'; options: { state: string } }
	playlist_is: { type: 'boolean'; options: { playlist: string } }
	song_is: { type: 'boolean'; options: { song: string; title: string; artist: string; id: string } }
	remaining_under: { type: 'boolean'; options: { seconds: number } }
	elapsed_at_least: { type: 'boolean'; options: { seconds: number } }
	control_disabled: { type: 'boolean'; options: Record<string, never> }
	action_failed: { type: 'boolean'; options: { action: string } }
	action_pending: { type: 'boolean'; options: { action: string } }
	no_track: { type: 'boolean'; options: Record<string, never> }
	muted: { type: 'boolean'; options: Record<string, never> }
	shuffle_on: { type: 'boolean'; options: Record<string, never> }
	shuffle_mode_is: { type: 'boolean'; options: { mode: string } }
	repeat_is: { type: 'boolean'; options: { mode: string } }
	default_playlist_playing: { type: 'boolean'; options: Record<string, never> }
	bridge_update_available: { type: 'boolean'; options: Record<string, never> }
	bridge_update_armed: { type: 'boolean'; options: Record<string, never> }
	bridge_updating: { type: 'boolean'; options: Record<string, never> }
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
		tooltip: 'A whole number of seconds.',
		default: 10,
		min: 0,
		max: 86400,
		asInteger: true,
	} as const

	const defs: CompanionFeedbackDefinitions<FeedbacksSchema> = {
		player_state: {
			name: 'Player is in a state',
			description: 'True while Music is in the chosen state: playing, paused or stopped.',
			type: 'boolean',
			defaultStyle: green,
			options: [
				{
					id: 'state',
					type: 'dropdown',
					label: 'State',
					tooltip: 'Which state makes the feedback true.',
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
			description: 'True while the chosen playlist is the one Music is playing from.',
			type: 'boolean',
			defaultStyle: green,
			options: [
				{
					id: 'playlist',
					type: 'dropdown',
					label: 'Playlist (by name; a playlist id also works)',
					tooltip: "Pick one of this Mac's playlists, or type a name or id.",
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
			description: 'True while the song with this title (and artist) or id is the one playing.',
			type: 'boolean',
			defaultStyle: green,
			options: [
				songOption(self.songChoices, self.hasFeature('tracks')),
				{
					id: 'title',
					type: 'textinput',
					label: 'Title (exact)',
					tooltip: "The song's title as it appears in Music. Variables are allowed.",
					default: '',
					useVariables: true,
				},
				{
					id: 'artist',
					type: 'textinput',
					label: 'Artist (optional)',
					tooltip: 'Leave empty to match any artist.',
					default: '',
					useVariables: true,
				},
				{
					id: 'id',
					type: 'textinput',
					label: 'Song id (optional; used instead)',
					tooltip: "A song's id from Music. If filled in, the title and artist are ignored.",
					default: '',
					useVariables: true,
				},
			],
			callback: (f) => {
				const t = self.playerState?.track
				if (!t) return false
				// A button saved before the dropdown existed has no `song`.
				const id = (f.options.song ?? '').trim() || f.options.id.trim()
				if (id !== '') return t.id === id
				if (f.options.title.trim() === '') return false
				return same(t.name, f.options.title) && (f.options.artist.trim() === '' || same(t.artist, f.options.artist))
			},
		},
		remaining_under: {
			name: 'Time left is under (seconds)',
			description:
				'True when the playing song has fewer than this many seconds left. Use it for a countdown that turns red.',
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
			description: 'True once the playing song has played for at least this many seconds.',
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
			description:
				"True while the playlist chosen in this connection's settings is the one Music is playing from. False if no default is set.",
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
		shuffle_on: {
			name: 'Shuffle is on',
			description: 'True while shuffle is on in Music.',
			type: 'boolean',
			defaultStyle: green,
			options: [],
			callback: () => self.playerState?.shuffle === true,
		},
		shuffle_mode_is: {
			name: 'Shuffle is by',
			description: 'True while Music is set to shuffle the chosen thing, whether or not shuffle is on.',
			type: 'boolean',
			defaultStyle: green,
			options: [
				{
					id: 'mode',
					type: 'dropdown',
					label: 'Shuffle by',
					tooltip: 'Which setting makes the feedback true.',
					default: 'songs',
					choices: SHUFFLE_MODE_CHOICES,
				},
			],
			callback: (f) => self.playerState?.shuffle_mode === f.options.mode,
		},
		repeat_is: {
			name: 'Repeat is set to',
			description: 'True while repeat is set as chosen.',
			type: 'boolean',
			defaultStyle: green,
			options: [
				{
					id: 'mode',
					type: 'dropdown',
					label: 'Repeat',
					tooltip: 'Which setting makes the feedback true.',
					default: 'all',
					choices: REPEAT_CHOICES,
				},
			],
			callback: (f) => self.playerState?.repeat === f.options.mode,
		},
		muted: {
			name: 'Muted (volume is 0)',
			description: "True while Music's volume is 0, whether it was set by Mute or by hand.",
			type: 'boolean',
			defaultStyle: { bgcolor: 0xcc0000, color: 0xffffff },
			options: [],
			callback: () => self.playerState?.muted ?? self.playerState?.volume === 0,
		},
		control_disabled: {
			name: 'Remote control is switched off on the Mac',
			description:
				"True when the bridge's remote control is off, so every action will fail until it is switched on in the bridge's menu.",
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
					tooltip: 'Limit this to one action, or choose Any to react to all of them.',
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
					tooltip: 'Limit this to one action, or choose Any to react to all of them.',
					default: 'any',
					choices: FAILURE_ACTIONS,
				},
			],
			callback: (f) => self.failedRecently(f.options.action),
		},
		bridge_update_available: {
			name: 'A newer bridge is available',
			description:
				'True when a newer apple-music-bridge has been released than the one on this Mac. It needs "Check for a newer bridge" ticked in the connection settings (it is by default), or a press of "Check for a newer bridge now".',
			type: 'boolean',
			defaultStyle: { bgcolor: 0xcc6600, color: 0xffffff },
			options: [],
			callback: () => self.bridgeUpdateAvailable(),
		},
		bridge_update_armed: {
			name: 'Bridge update is waiting for a second press',
			description:
				'True for 10 seconds after the first press of "Install the newest bridge". A second press installs it, so warn the person here: the Mac may need someone at it afterwards.',
			type: 'boolean',
			defaultStyle: { bgcolor: 0xcc0000, color: 0xffffff },
			options: [],
			callback: () => self.updateArmed,
		},
		bridge_updating: {
			name: 'The bridge is updating',
			description: 'True from the moment the bridge agrees to update until it is back with the new version.',
			type: 'boolean',
			defaultStyle: { bgcolor: 0x0044aa, color: 0xffffff },
			options: [],
			callback: () => self.updating,
		},
	}
	self.setFeedbackDefinitions(defs)
}

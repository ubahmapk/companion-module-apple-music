import type { CompanionActionDefinitions } from '@companion-module/base'
import type ModuleInstance from './main.js'
import { playlistChoices } from './state.js'
import type { RepeatMode, ShuffleMode } from './protocol.js'
import { REPEAT_CHOICES, SHUFFLE_MODE_CHOICES } from './choices.js'
import { UNATTENDED_RISK } from './remote-update.js'

type NoOptions = Record<string, never>

export type ActionsSchema = {
	play: { options: NoOptions }
	pause: { options: NoOptions }
	clear: { options: NoOptions }
	toggle: { options: NoOptions }
	next: { options: NoOptions }
	previous: { options: NoOptions }
	open: { options: NoOptions }
	mute: { options: NoOptions }
	unmute: { options: NoOptions }
	toggle_mute: { options: NoOptions }
	shuffle: { options: { want: 'on' | 'off' | 'toggle' } }
	shuffle_mode: { options: { mode: ShuffleMode } }
	repeat: { options: { mode: RepeatMode } }
	volume_set: { options: { level: number } }
	volume_up: { options: { step: number } }
	volume_down: { options: { step: number } }
	seek: { options: { seconds: number } }
	play_playlist: { options: { playlist: string } }
	play_default_playlist: { options: NoOptions }
	set_default_playlist: { options: { playlist: string } }
	play_song: { options: { title: string; artist: string; id: string; once?: boolean } }
	refresh_playlists: { options: NoOptions }
	check_bridge_update: { options: NoOptions }
	update_bridge: { options: NoOptions }
}

export function UpdateActions(self: ModuleInstance): void {
	const choices = playlistChoices(self.playlists ?? [])
	const stepField = {
		id: 'step',
		type: 'number',
		label: 'Step (volume points)',
		tooltip: "How many volume points to move. Music's volume runs from 0 to 100.",
		default: 5,
		min: 1,
		max: 100,
		asInteger: true,
	} as const

	const songOptions = [
		{
			id: 'title',
			type: 'textinput',
			label: 'Song title (exact)',
			tooltip: "The song's title as it appears in Music. Variables are allowed.",
			default: '',
			useVariables: true,
		},
		{
			id: 'artist',
			type: 'textinput',
			label: 'Artist (optional, exact)',
			tooltip: 'Use this when several artists have a song with the same title. Leave empty to match any artist.',
			default: '',
			useVariables: true,
		},
		{
			id: 'id',
			type: 'textinput',
			label: 'Song id (optional; used instead of title and artist)',
			tooltip: "A song's id from Music. If this is filled in, the title and artist are ignored.",
			default: '',
			useVariables: true,
		},
	] as const

	const defs: CompanionActionDefinitions<ActionsSchema> = {
		play: {
			name: 'Play',
			description: 'Starts or resumes playback in Music on the Mac.',
			options: [],
			callback: async () => self.sendSimple('play'),
		},
		pause: {
			name: 'Pause',
			description: 'Pauses playback in Music. Press Play to carry on from the same place.',
			options: [],
			callback: async () => self.sendSimple('pause'),
		},
		clear: {
			name: 'Clear (stop and unload the track)',
			description:
				'Stops playback and unloads the current song, so Music has nothing loaded. Needs a bridge that lists the clear feature.',
			options: [],
			callback: async () => self.clear(),
		},
		toggle: {
			name: 'Play or pause',
			description: 'Pauses if Music is playing and plays if it is paused. Good for a single button.',
			options: [],
			callback: async () => self.sendSimple('toggle'),
		},
		next: {
			name: 'Next track',
			description: 'Moves to the next song and plays it, also when Music is paused.',
			options: [],
			callback: async () => self.sendSimple('next'),
		},
		previous: {
			name: 'Previous track',
			description: 'Plays the song before from its beginning, also when Music is paused.',
			options: [],
			callback: async () => self.sendSimple('previous'),
		},
		open: {
			name: 'Open Music',
			description: 'Opens the Music app on the Mac if it is not already running.',
			options: [],
			callback: async () => self.sendSimple('open'),
		},
		mute: {
			name: 'Mute',
			description:
				"Sets Music's volume to 0 and remembers the level it was at. Needs a bridge that lists the mute feature.",
			options: [],
			callback: async () => self.setMute('mute'),
		},
		unmute: {
			name: 'Unmute',
			description:
				"Puts Music's volume back to the level it had before Mute. If none is remembered, the volume goes to 30.",
			options: [],
			callback: async () => self.setMute('unmute'),
		},
		toggle_mute: {
			name: 'Mute or unmute',
			description: 'Mutes if Music is audible and unmutes if it is at volume 0. Good for a single button.',
			options: [],
			callback: async () => self.setMute('toggle'),
		},
		shuffle: {
			name: 'Shuffle',
			description: 'Turns shuffle on or off, or switches it. It applies to all of Music, not to one playlist.',
			options: [
				{
					id: 'want',
					type: 'dropdown',
					label: 'Shuffle',
					tooltip: 'On, off, or the opposite of what it is now.',
					default: 'toggle',
					choices: [
						{ id: 'toggle', label: 'On or off (toggle)' },
						{ id: 'on', label: 'On' },
						{ id: 'off', label: 'Off' },
					],
				},
			],
			callback: async (e) => self.setShuffle(e.options.want),
		},
		shuffle_mode: {
			name: 'Shuffle by',
			description: 'Chooses what Music shuffles: songs, albums or groupings. It does not turn shuffle on.',
			options: [
				{
					id: 'mode',
					type: 'dropdown',
					label: 'Shuffle by',
					tooltip: 'What is put in a random order.',
					default: 'songs',
					choices: SHUFFLE_MODE_CHOICES,
				},
			],
			callback: async (e) => self.setShuffleMode(e.options.mode),
		},
		repeat: {
			name: 'Repeat',
			description: 'Sets repeat to off, one song or all. It applies to all of Music, not to one playlist.',
			options: [
				{
					id: 'mode',
					type: 'dropdown',
					label: 'Repeat',
					tooltip: 'Off, the current song, or everything being played.',
					default: 'off',
					choices: REPEAT_CHOICES,
				},
			],
			callback: async (e) => self.setRepeat(e.options.mode),
		},
		volume_set: {
			name: 'Set volume',
			description: "Sets Music's own volume (0 to 100). It does not change the Mac's system volume.",
			options: [
				{
					id: 'level',
					type: 'number',
					label: 'Volume (0 to 100)',
					tooltip: "0 is silent and 100 is full. This is Music's own volume, not the Mac's.",
					default: 50,
					min: 0,
					max: 100,
					asInteger: true,
				},
			],
			callback: async (e) => self.setVolume(e.options.level),
		},
		volume_up: {
			name: 'Volume up',
			description: "Raises Music's volume by the step. It stops at 100.",
			options: [stepField],
			callback: async (e) => self.stepVolume(e.options.step),
		},
		volume_down: {
			name: 'Volume down',
			description: "Lowers Music's volume by the step. It stops at 0.",
			options: [stepField],
			callback: async (e) => self.stepVolume(-e.options.step),
		},
		seek: {
			name: 'Jump to a time in the song',
			description: 'Moves the playing song to this many seconds from its start.',
			options: [
				{
					id: 'seconds',
					type: 'number',
					label: 'Seconds from the start',
					tooltip: 'For example, 90 jumps to 1:30.',
					default: 0,
					min: 0,
					max: 86400,
					asInteger: true,
				},
			],
			callback: async (e) => self.seek(e.options.seconds),
		},
		play_playlist: {
			name: 'Play playlist',
			description: 'Plays the chosen playlist. The action fails if no playlist has that name.',
			options: [
				{
					id: 'playlist',
					type: 'dropdown',
					label: 'Playlist (by name; a playlist id also works)',
					tooltip: "Pick one of this Mac's playlists, or type a name or id. Variables are not used in this field.",
					choices,
					default: choices[0]?.id ?? '',
					allowCustom: true,
				},
			],
			callback: async (e) => self.playPlaylist(e.options.playlist),
		},
		play_default_playlist: {
			name: 'Play the default playlist',
			description:
				'Plays the playlist chosen in this connection\'s settings, so one button can mean a different playlist on each Mac. Fails with "No default" if none is set.',
			options: [],
			callback: async () => self.playDefaultPlaylist(),
		},
		set_default_playlist: {
			name: 'Set the default playlist (saved in this connection)',
			description:
				"Changes the default playlist in this connection's settings. It is saved, and stays after Companion restarts. An empty value clears it.",
			options: [
				{
					id: 'playlist',
					type: 'dropdown',
					label: 'Playlist (by name; a playlist id also works; empty clears it)',
					tooltip: "Pick one of this Mac's playlists, or type a name or id. Empty removes the default.",
					choices,
					default: choices[0]?.id ?? '',
					allowCustom: true,
				},
			],
			callback: async (e) => self.setDefaultPlaylist(e.options.playlist),
		},
		play_song: {
			name: 'Play song',
			description: 'Plays one song, found by exact title (and artist) or by its id.',
			options: [
				...songOptions,
				...(self.hasFeature('play_track_once')
					? ([
							{
								id: 'once',
								type: 'checkbox',
								label: 'Stop after this song',
								tooltip: 'On: Music stops when the song ends. Off: Music carries on with what follows in its queue.',
								default: true,
							},
						] as const)
					: []),
			],
			callback: async (e) =>
				self.playSong({
					title: e.options.title,
					artist: e.options.artist,
					id: e.options.id,
					once: e.options.once === true,
				}),
		},
		refresh_playlists: {
			name: 'Refresh the playlist list',
			description:
				"Reads the Mac's playlists again so the playlist dropdowns and preset buttons are up to date. This also happens when the connection is made.",
			options: [],
			callback: async () => self.refreshPlaylists(),
		},
		check_bridge_update: {
			name: 'Check for a newer bridge now',
			description:
				'Asks GitHub right away whether a newer apple-music-bridge has been released, and updates the bridge version variables and the "A newer bridge is available" feedback. This works even when the daily check is switched off in the settings.',
			options: [],
			callback: async () => self.checkBridgeUpdate(),
		},
		update_bridge: {
			name: 'Install the newest bridge (press twice)',
			description: `Press twice within 10 seconds to have the bridge install the newest release and restart. The Mac must have "Allow Companion to install updates" ticked in the bridge's menu. ${UNATTENDED_RISK}`,
			options: [
				{
					id: 'risk',
					type: 'static-text',
					label: 'Before you use this',
					tooltip: 'What can go wrong when nobody is at that Mac.',
					value: UNATTENDED_RISK,
				},
			],
			callback: async () => self.updateBridge(),
		},
	}
	self.setActionDefinitions(defs)
}

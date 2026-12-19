import type { CompanionActionDefinitions } from '@companion-module/base'
import type ModuleInstance from './main.js'
import { playlistChoices } from './state.js'
import type { RepeatMode, ShuffleMode } from './protocol.js'
import { REPEAT_CHOICES, SHUFFLE_MODE_CHOICES, songOption } from './choices.js'
import { UNATTENDED_RISK } from './remote-update.js'
import { runUrgent } from './urgent.js'

type NoOptions = Record<string, never>
type Urgent = { urgent?: boolean }

/** Actions that send a command to Music, and so can be made urgent. */
const URGENT_ACTIONS = [
	'play',
	'pause',
	'clear',
	'toggle',
	'next',
	'previous',
	'open',
	'mute',
	'unmute',
	'toggle_mute',
	'shuffle',
	'shuffle_mode',
	'repeat',
	'volume_set',
	'volume_up',
	'volume_down',
	'seek',
	'play_playlist',
	'play_default_playlist',
	'play_song',
] as const

const urgentOption = {
	id: 'urgent',
	type: 'checkbox',
	label: 'Urgent: go ahead of waiting commands',
	tooltip:
		'On: this runs before anything waiting and cancels the command now running (Pause and Clear always do). Off: it waits its turn. Needs a bridge that lists the queue feature.',
	default: false,
} as const

/** A definition seen without its per-action types, for adding the urgent option to many at once. */
type AnyDefinition = {
	options: unknown[]
	callback: (event: { options: { urgent?: boolean } }, context: unknown) => Promise<void>
}

export type ActionsSchema = {
	play: { options: Urgent }
	pause: { options: Urgent }
	clear: { options: Urgent }
	toggle: { options: Urgent }
	next: { options: Urgent }
	previous: { options: Urgent }
	open: { options: Urgent }
	mute: { options: Urgent }
	unmute: { options: Urgent }
	toggle_mute: { options: Urgent }
	shuffle: { options: { want: 'on' | 'off' | 'toggle'; urgent?: boolean } }
	shuffle_mode: { options: { mode: ShuffleMode; urgent?: boolean } }
	repeat: { options: { mode: RepeatMode; urgent?: boolean } }
	volume_set: { options: { level: number; urgent?: boolean } }
	volume_up: { options: { step: number; urgent?: boolean } }
	volume_down: { options: { step: number; urgent?: boolean } }
	seek: { options: { seconds: number; urgent?: boolean } }
	play_playlist: { options: { playlist: string; urgent?: boolean } }
	play_default_playlist: { options: Urgent }
	set_default_playlist: { options: { playlist: string } }
	play_song: { options: { song: string; title: string; artist: string; id: string; once?: boolean; urgent?: boolean } }
	refresh_playlists: { options: NoOptions }
	refresh_songs: { options: NoOptions }
	check_bridge_update: { options: NoOptions }
	update_bridge: { options: NoOptions }
	queue_clear: { options: NoOptions }
	fade_out: { options: { seconds: number } }
	crossfade: {
		options: {
			seconds: number
			target: 'next' | 'song' | 'playlist'
			playlist: string
			song: string
			title: string
			artist: string
			id: string
		}
	}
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
		songOption(self.songChoices, self.hasFeature('tracks')),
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
					song: e.options.song,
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
		refresh_songs: {
			name: 'Refresh the song list',
			description:
				"Reads the Mac's library again, so songs added since show in the song dropdowns. The list is otherwise read once.",
			options: [],
			callback: async () => self.refreshSongs(),
		},
		check_bridge_update: {
			name: 'Check for a newer bridge now',
			description:
				'Asks GitHub right away whether a newer apple-music-bridge has been released, and updates the bridge version variables and the "A newer bridge is available" feedback. This works even when the daily check is switched off in the settings.',
			options: [],
			callback: async () => self.checkBridgeUpdate(),
		},
		fade_out: {
			name: 'Fade out and stop',
			description:
				'Lowers the volume in a straight line to 0, stops and unloads the song, then puts the volume back, so the next song starts at the level it was. Only while a song is playing. Pause and Clear cancel it; the bridge then puts the volume back once nothing is playing. It never raises the volume of a song that is playing. A second press while it runs is ignored. Needs a bridge that lists the fade feature.',
			options: [
				{
					id: 'seconds',
					type: 'number',
					label: 'Seconds to fade over',
					tooltip: 'From 1 to 30 seconds.',
					default: 5,
					min: 1,
					max: 30,
					asInteger: true,
				},
			],
			callback: async (e) => self.fadeOut(e.options.seconds),
		},
		crossfade: {
			name: 'Crossfade to the next song, a song or a playlist',
			description:
				'Lowers the volume, switches while it is silent, then raises it again to the level it had. The two songs never overlap: Music plays one at a time. Only while a song is playing. Pause and Clear cancel it. If the switch fails, the old song stays silent at volume 0 and Unmute brings the sound back. The song information on other buttons stands still until it ends. A second press of this, Next or Previous while it runs is ignored. Needs a bridge that lists the crossfade feature.',
			options: [
				{
					id: 'seconds',
					type: 'number',
					label: 'Seconds, from the start of the fade down to the end of the fade up',
					tooltip: 'From 1 to 30. Half goes to each fade. A slow playlist start adds to it.',
					default: 6,
					min: 1,
					max: 30,
					asInteger: true,
				},
				{
					id: 'target',
					type: 'dropdown',
					label: 'Go to',
					tooltip:
						'The next song in Music, a song you name, or a playlist. A song carries on through what follows it, as Play song does.',
					choices: [
						{ id: 'next', label: 'The next song' },
						{ id: 'song', label: 'A song' },
						{ id: 'playlist', label: 'A playlist' },
					],
					default: 'next',
				},
				{
					id: 'playlist',
					type: 'dropdown',
					label: 'Playlist (by name; a playlist id also works)',
					tooltip: "Pick one of this Mac's playlists, or type a name or id.",
					choices,
					default: choices[0]?.id ?? '',
					allowCustom: true,
					isVisibleExpression: '$(options:target) == "playlist"',
				},
				...songOptions.map((o) => ({ ...o, isVisibleExpression: '$(options:target) == "song"' })),
			],
			callback: async (e) => self.crossfade(e.options),
		},
		queue_clear: {
			name: 'Clear the queue',
			description:
				'Drops every command waiting in the bridge. The command running now finishes. Needs a bridge that lists the queue feature.',
			options: [],
			callback: async () => self.clearQueue(),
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
	if (self.hasFeature('queue')) {
		for (const id of URGENT_ACTIONS) {
			const def = defs[id] as unknown as AnyDefinition
			const original = def.callback
			def.options = [...def.options, urgentOption]
			def.callback = async (e, ctx) => runUrgent(e.options.urgent === true, async () => original(e, ctx))
		}
	}
	self.setActionDefinitions(defs)
}

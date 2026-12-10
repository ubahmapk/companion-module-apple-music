import type { CompanionActionDefinitions } from '@companion-module/base'
import type ModuleInstance from './main.js'
import { playlistChoices } from './state.js'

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
	volume_set: { options: { level: number } }
	volume_up: { options: { step: number } }
	volume_down: { options: { step: number } }
	seek: { options: { seconds: number } }
	play_playlist: { options: { playlist: string } }
	play_default_playlist: { options: NoOptions }
	set_default_playlist: { options: { playlist: string } }
	play_song: { options: { title: string; artist: string; id: string; once?: boolean } }
	refresh_playlists: { options: NoOptions }
}

export function UpdateActions(self: ModuleInstance): void {
	const choices = playlistChoices(self.playlists ?? [])
	const stepField = {
		id: 'step',
		type: 'number',
		label: 'Step (volume points)',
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
			default: '',
			useVariables: true,
		},
		{
			id: 'artist',
			type: 'textinput',
			label: 'Artist (optional, exact)',
			default: '',
			useVariables: true,
		},
		{
			id: 'id',
			type: 'textinput',
			label: 'Song id (optional; used instead of title and artist)',
			default: '',
			useVariables: true,
		},
	] as const

	const defs: CompanionActionDefinitions<ActionsSchema> = {
		play: { name: 'Play', options: [], callback: async () => self.sendSimple('play') },
		pause: { name: 'Pause', options: [], callback: async () => self.sendSimple('pause') },
		clear: {
			name: 'Clear (stop and unload the track)',
			options: [],
			callback: async () => self.clear(),
		},
		toggle: { name: 'Play or pause', options: [], callback: async () => self.sendSimple('toggle') },
		next: { name: 'Next track', options: [], callback: async () => self.sendSimple('next') },
		previous: { name: 'Previous track', options: [], callback: async () => self.sendSimple('previous') },
		open: { name: 'Open Music', options: [], callback: async () => self.sendSimple('open') },
		mute: { name: 'Mute', options: [], callback: async () => self.setMute('mute') },
		unmute: { name: 'Unmute', options: [], callback: async () => self.setMute('unmute') },
		toggle_mute: { name: 'Mute or unmute', options: [], callback: async () => self.setMute('toggle') },
		volume_set: {
			name: 'Set volume',
			options: [
				{ id: 'level', type: 'number', label: 'Volume (0 to 100)', default: 50, min: 0, max: 100, asInteger: true },
			],
			callback: async (e) => self.setVolume(e.options.level),
		},
		volume_up: {
			name: 'Volume up',
			options: [stepField],
			callback: async (e) => self.stepVolume(e.options.step),
		},
		volume_down: {
			name: 'Volume down',
			options: [stepField],
			callback: async (e) => self.stepVolume(-e.options.step),
		},
		seek: {
			name: 'Jump to a time in the song',
			options: [
				{
					id: 'seconds',
					type: 'number',
					label: 'Seconds from the start',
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
			callback: async (e) => self.playPlaylist(e.options.playlist),
		},
		play_default_playlist: {
			name: 'Play the default playlist',
			options: [],
			callback: async () => self.playDefaultPlaylist(),
		},
		set_default_playlist: {
			name: 'Set the default playlist (saved in this connection)',
			options: [
				{
					id: 'playlist',
					type: 'dropdown',
					label: 'Playlist (by name; a playlist id also works; empty clears it)',
					choices,
					default: choices[0]?.id ?? '',
					allowCustom: true,
				},
			],
			callback: async (e) => self.setDefaultPlaylist(e.options.playlist),
		},
		play_song: {
			name: 'Play song',
			options: [
				...songOptions,
				...(self.hasFeature('play_track_once')
					? ([
							{
								id: 'once',
								type: 'checkbox',
								label: 'Stop after this song',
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
			options: [],
			callback: async () => self.refreshPlaylists(),
		},
	}
	self.setActionDefinitions(defs)
}

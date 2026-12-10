import type { SomeCompanionConfigField } from '@companion-module/base'
import type { PlaylistRef } from './protocol.js'
import { playlistChoices } from './state.js'

export type ModuleConfig = {
	host: string
	port: number
	/** Playlist name (or id) for "Play the default playlist"; blank for none. */
	default_playlist?: string
}

/** The playlists are this Mac's, once read; the list is read again each time the settings are opened. */
export function GetConfigFields(playlists: PlaylistRef[] = []): SomeCompanionConfigField[] {
	const choices = [{ id: '', label: '(none)' }, ...playlistChoices(playlists)]
	return [
		{
			type: 'static-text',
			id: 'info',
			label: 'About',
			width: 12,
			value:
				'Needs apple-music-bridge running on the Mac. In its menu bar icon, choose "Network address…" to let other computers connect, and "Change Companion address…" to add this Companion server\'s address. Use the Mac\'s IP address here.',
		},
		{
			type: 'textinput',
			id: 'host',
			label: 'Mac address (name or IP)',
			width: 8,
			default: '127.0.0.1',
		},
		{
			type: 'number',
			id: 'port',
			label: 'Bridge port',
			width: 4,
			min: 1,
			max: 65535,
			default: 8765,
		},
		{
			type: 'dropdown',
			id: 'default_playlist',
			label: 'Default playlist (optional)',
			width: 12,
			choices,
			default: '',
			allowCustom: true,
			tooltip:
				'A playlist on this Mac, by name (a playlist id also works). "Play the default playlist" plays it; "Set the default playlist" changes it. The list is empty until the Mac has been reached.',
		},
	]
}

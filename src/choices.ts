import type { CompanionInputFieldDropdown } from '@companion-module/base'
import type { Choice } from './state.js'
import type { RepeatMode, ShuffleMode } from './protocol.js'

export const SHUFFLE_MODE_CHOICES: { id: ShuffleMode; label: string }[] = [
	{ id: 'songs', label: 'Songs' },
	{ id: 'albums', label: 'Albums' },
	{ id: 'groupings', label: 'Groupings' },
]

export const REPEAT_CHOICES: { id: RepeatMode; label: string }[] = [
	{ id: 'off', label: 'Off' },
	{ id: 'one', label: 'One song' },
	{ id: 'all', label: 'All' },
]

/** The option that picks a song from this Mac's list, shared by the action and the feedback. */
export function songOption(songs: Choice[] | undefined, canList: boolean): CompanionInputFieldDropdown<'song'> {
	const none = !canList
		? 'Update the bridge to list songs'
		: songs === undefined
			? 'Reading the song list…'
			: 'None: use the title or id below'
	return {
		id: 'song',
		type: 'dropdown',
		label: 'Song from this Mac (type to search; works on this Mac only)',
		tooltip:
			'A song picked here is stored by its id, which only this Mac knows. For a button that must work on several Macs, choose None and fill in the title and artist.',
		default: '',
		choices: [{ id: '', label: none }, ...(songs ?? [])],
		// A saved id stays valid before the list is read; typed search text is not offered as one.
		allowCustom: true,
		regex: '/^([0-9A-F]{16})?$/',
		minChoicesForSearch: 10,
	}
}

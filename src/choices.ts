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

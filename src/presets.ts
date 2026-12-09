import type { ModuleSchema } from './main.js'
import type ModuleInstance from './main.js'
import type { CompanionPresetDefinitions, CompanionPresetSection } from '@companion-module/base'

export function UpdatePresets(self: ModuleInstance): void {
	const names = ['play', 'pause', 'stop', 'next', 'previous'] as const
	const labels = { play: 'Play', pause: 'Pause', stop: 'Stop', next: 'Next', previous: 'Previous' }

	const structure: CompanionPresetSection[] = [
		{
			id: 'transport',
			name: 'Transport',
			definitions: [
				{
					id: 'transport_buttons',
					name: 'Transport',
					type: 'simple',
					presets: [...names],
				},
			],
		},
	]

	const presets: CompanionPresetDefinitions<ModuleSchema> = {}
	for (const name of names) {
		presets[name] = {
			type: 'simple',
			name: labels[name],
			style: { text: labels[name], size: 'auto', color: 0xffffff, bgcolor: 0x000000 },
			steps: [{ down: [{ actionId: name, options: {} }], up: [] }],
			feedbacks:
				name === 'play' || name === 'pause' || name === 'stop'
					? [
							{
								feedbackId: 'player_state',
								options: { state: name === 'play' ? 'playing' : name === 'pause' ? 'paused' : 'stopped' },
								style: { bgcolor: 0x008800, color: 0xffffff },
							},
						]
					: [],
		}
	}

	self.setPresetDefinitions(structure, presets)
}

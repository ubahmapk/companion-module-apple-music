import type ModuleInstance from './main.js'

export type ActionsSchema = {
	play: { options: Record<string, never> }
	pause: { options: Record<string, never> }
	stop: { options: Record<string, never> }
	toggle: { options: Record<string, never> }
	next: { options: Record<string, never> }
	previous: { options: Record<string, never> }
}

const SIMPLE = {
	play: 'Play',
	pause: 'Pause',
	stop: 'Stop (unload the track)',
	toggle: 'Play or pause',
	next: 'Next track',
	previous: 'Previous track',
} as const

export function UpdateActions(self: ModuleInstance): void {
	const defs: Record<string, unknown> = {}
	for (const [name, label] of Object.entries(SIMPLE)) {
		defs[name] = {
			name: label,
			options: [],
			callback: async () => {
				await self.send(name)
			},
		}
	}
	self.setActionDefinitions(defs as Parameters<ModuleInstance['setActionDefinitions']>[0])
}

import type { SomeCompanionConfigField } from '@companion-module/base'

export type ModuleConfig = {
	host: string
	port: number
}

export function GetConfigFields(): SomeCompanionConfigField[] {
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
	]
}

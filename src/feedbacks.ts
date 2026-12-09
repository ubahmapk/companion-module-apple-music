import type ModuleInstance from './main.js'

export type FeedbacksSchema = {
	player_state: {
		type: 'boolean'
		options: { state: string }
	}
}

export function UpdateFeedbacks(self: ModuleInstance): void {
	self.setFeedbackDefinitions({
		player_state: {
			name: 'Player is in a state',
			type: 'boolean',
			defaultStyle: { bgcolor: 0x008800, color: 0xffffff },
			options: [
				{
					id: 'state',
					type: 'dropdown',
					label: 'State',
					default: 'playing',
					choices: [
						{ id: 'playing', label: 'Playing' },
						{ id: 'paused', label: 'Paused' },
						{ id: 'stopped', label: 'Stopped' },
					],
				},
			],
			callback: (feedback) => self.playerState?.state === feedback.options.state,
		},
	})
}

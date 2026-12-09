import type ModuleInstance from './main.js'
import type { PlayerState } from './protocol.js'

export type VariablesSchema = {
	state: string
	track: string
	artist: string
	album: string
	playlist: string
	volume: number
	duration: string
}

export function UpdateVariableDefinitions(self: ModuleInstance): void {
	self.setVariableDefinitions({
		state: { name: 'Player state (playing, paused, stopped)' },
		track: { name: 'Track name' },
		artist: { name: 'Artist' },
		album: { name: 'Album' },
		playlist: { name: 'Playlist' },
		volume: { name: 'Volume (0 to 100)' },
		duration: { name: 'Track length (m:ss)' },
	})
}

function clock(seconds: number | undefined): string {
	if (seconds === undefined || !Number.isFinite(seconds)) return ''
	const whole = Math.max(0, Math.round(seconds))
	return `${String(Math.floor(whole / 60))}:${String(whole % 60).padStart(2, '0')}`
}

/** Values for the variables when the bridge reports no state (Music closed or link down). */
export function variableValues(s: PlayerState | null): VariablesSchema {
	return {
		state: s?.state ?? 'unknown',
		track: s?.track?.name ?? '',
		artist: s?.track?.artist ?? '',
		album: s?.track?.album ?? '',
		playlist: s?.playlist?.name ?? '',
		volume: s?.volume ?? 0,
		duration: clock(s?.track?.duration),
	}
}

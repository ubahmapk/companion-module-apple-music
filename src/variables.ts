import type ModuleInstance from './main.js'
import type { PlayerState } from './protocol.js'
import { clock, type Timing } from './state.js'
import { isNewer } from './update.js'

export type VariablesSchema = {
	state: string
	track: string
	artist: string
	album: string
	playlist: string
	volume: number
	muted: string
	duration: string
	duration_seconds: number
	elapsed: string
	elapsed_seconds: number
	remaining: string
	remaining_seconds: number
	control: string
	last_result: string
	last_error: string
	failure_text: string
	default_playlist: string
	bridge_version: string
	latest_bridge_version: string
	bridge_update: string
}

export function UpdateVariableDefinitions(self: ModuleInstance): void {
	self.setVariableDefinitions({
		state: { name: 'Player state (playing, paused, stopped, unknown)' },
		track: { name: 'Track name' },
		artist: { name: 'Artist' },
		album: { name: 'Album' },
		playlist: { name: 'Playlist' },
		volume: { name: 'Volume (0 to 100)' },
		muted: { name: 'Muted (yes, no, unknown)' },
		duration: { name: 'Track length (m:ss)' },
		duration_seconds: { name: 'Track length in seconds' },
		elapsed: { name: 'Time played (m:ss)' },
		elapsed_seconds: { name: 'Time played in seconds' },
		remaining: { name: 'Time left (m:ss)' },
		remaining_seconds: { name: 'Time left in seconds' },
		control: { name: 'Remote control (on, off)' },
		last_result: { name: 'Result of the last action (ok, or the failure code)' },
		last_error: { name: 'Message for the last failed action' },
		failure_text: { name: 'Short text for a button while its action has just failed (blank otherwise)' },
		default_playlist: { name: 'Default playlist set on this connection (blank if none)' },
		bridge_version: { name: 'Version of the bridge on that Mac (blank until connected)' },
		latest_bridge_version: { name: 'Newest bridge version released (blank until checked)' },
		bridge_update: { name: 'Newer bridge available (yes, no, unknown)' },
	})
}

/** The bridge's own version, the newest release, and whether the bridge is behind. */
export function updateValues(
	bridge: string | undefined,
	latest: string | undefined,
): Pick<VariablesSchema, 'bridge_version' | 'latest_bridge_version' | 'bridge_update'> {
	return {
		bridge_version: bridge ?? '',
		latest_bridge_version: latest ?? '',
		bridge_update: bridge && latest ? (isNewer(latest, bridge) ? 'yes' : 'no') : 'unknown',
	}
}

/** Values for the player variables; blank or unknown when the bridge reports nothing. */
export function playerValues(
	s: PlayerState | null,
	t: Timing,
): Pick<
	VariablesSchema,
	| 'state'
	| 'track'
	| 'artist'
	| 'album'
	| 'playlist'
	| 'volume'
	| 'muted'
	| 'duration'
	| 'duration_seconds'
	| 'elapsed'
	| 'elapsed_seconds'
	| 'remaining'
	| 'remaining_seconds'
> {
	return {
		state: s?.state ?? 'unknown',
		track: s?.track?.name ?? '',
		artist: s?.track?.artist ?? '',
		album: s?.track?.album ?? '',
		playlist: s?.playlist?.name ?? '',
		volume: s?.volume ?? 0,
		muted: s ? ((s.muted ?? s.volume === 0) ? 'yes' : 'no') : 'unknown',
		duration: clock(t.duration),
		duration_seconds: t.duration === undefined ? 0 : Math.round(t.duration),
		elapsed: clock(t.elapsed),
		elapsed_seconds: t.elapsed ?? 0,
		remaining: clock(t.remaining),
		remaining_seconds: t.remaining ?? 0,
	}
}

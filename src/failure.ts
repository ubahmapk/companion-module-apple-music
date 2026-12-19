import type { PlayerState } from './protocol.js'

/** How long a button shows that its action failed. */
export const FAILURE_HOLD_MS = 3000

/** What the person at the Companion screen sees when an action fails. */
export type FailureWording = {
	/** For a button: short, so it fits. */
	short: string
	/** For Companion's own error display and the log: a full sentence. */
	long: string
}

/** The actions a feedback can be limited to, as the module names them when it records a result. */
export const FAILURE_ACTIONS: { id: string; label: string }[] = [
	{ id: 'any', label: 'Any action' },
	{ id: 'play', label: 'Play' },
	{ id: 'pause', label: 'Pause' },
	{ id: 'clear', label: 'Clear' },
	{ id: 'fade_out', label: 'Fade out' },
	{ id: 'crossfade', label: 'Crossfade' },
	{ id: 'toggle', label: 'Play or pause' },
	{ id: 'next', label: 'Next track' },
	{ id: 'previous', label: 'Previous track' },
	{ id: 'open', label: 'Open Music' },
	{ id: 'volume', label: 'Volume' },
	{ id: 'mute', label: 'Mute' },
	{ id: 'shuffle', label: 'Shuffle' },
	{ id: 'repeat', label: 'Repeat' },
	{ id: 'seek', label: 'Seek' },
	{ id: 'play_playlist', label: 'Play a playlist' },
	{ id: 'play_default_playlist', label: 'Play the default playlist' },
	{ id: 'play_song', label: 'Play a song' },
	{ id: 'refresh_playlists', label: 'Refresh playlists' },
	{ id: 'refresh_songs', label: 'Refresh songs' },
	{ id: 'update_bridge', label: 'Install the newest bridge' },
	{ id: 'queue_clear', label: 'Clear the queue' },
]

const nothingLoaded = (s: PlayerState | null): boolean => s !== null && s.state === 'stopped' && !s.track

/**
 * Plain words for a failed action. `message` is the bridge's own text, kept as a fallback so a code
 * we have not seen still says something. A Play that changed nothing is reported, not worked around:
 * choosing what to play is the operator's decision.
 */
export function describeFailure(
	action: string,
	code: string,
	message: string,
	state: PlayerState | null,
): FailureWording {
	if (code === 'not_confirmed' && nothingLoaded(state)) {
		if (action === 'play' || action === 'toggle') {
			return { short: 'Nothing\nto play', long: 'Nothing to play. Choose a song or playlist in Music first.' }
		}
		if (action === 'next' || action === 'previous') {
			return {
				short: 'Nothing\nloaded',
				long: 'Nothing is loaded in Music, so there is no next or previous song. Choose a song or playlist first.',
			}
		}
	}
	if (code === 'not_confirmed' && action === 'previous') {
		return {
			short: 'No\neffect',
			long: 'No other song started. There may be no song before this one; check Music on that Mac.',
		}
	}
	switch (code) {
		case 'not_confirmed':
			return {
				short: 'No\neffect',
				long: 'Music accepted the command, but nothing changed. Check Music on that Mac.',
			}
		case 'not_running':
			return { short: 'Music is\nnot open', long: 'Music is not open on that Mac.' }
		case 'permission_denied':
			return {
				short: 'Music\nblocked',
				long: 'macOS has not allowed the bridge to control Music. Allow it in System Settings, Privacy & Security, Automation.',
			}
		case 'not_playing':
			return { short: 'Not\nplaying', long: 'Nothing is playing, so there is nothing to fade out.' }
		case 'control_disabled':
			return { short: 'Control\nis off', long: 'Remote control is switched off in the bridge on that Mac.' }
		case 'no_default':
			return { short: 'No\ndefault', long: message }
		case 'not_found':
			return { short: 'Not\nfound', long: message }
		case 'timeout':
			return { short: 'No\nanswer', long: 'The Mac did not answer in time.' }
		case 'busy':
			return { short: 'Busy,\nretry', long: 'The bridge was busy with another request. Try again.' }
		case 'queue_full':
			return {
				short: 'Queue\nfull',
				long: 'The bridge already has its limit of commands waiting. Try again in a moment.',
			}
		case 'duplicate':
			return { short: 'Already\nwaiting', long: 'The same command is already waiting its turn in the bridge.' }
		case 'expired':
			return { short: 'Waited\ntoo long', long: 'The command waited more than a minute for its turn and was dropped.' }
		case 'unreachable':
			return { short: 'Not\nlinked', long: 'Not connected to the bridge.' }
		case 'bridge_too_old':
			return { short: 'Update\nbridge', long: 'The bridge on that Mac is too old for this action. Update it.' }
		case 'update_disabled':
			return {
				short: 'Updates\nnot allowed',
				long: 'That Mac has not ticked "Allow Companion to install updates" in the bridge\'s menu.',
			}
		case 'update_unavailable':
			return { short: 'Cannot\nupdate', long: message }
		case 'update_busy':
			return { short: 'Already\nupdating', long: message }
		case 'update_pending':
			return { short: 'Needs\na visit', long: message }
		case 'up_to_date':
			return { short: 'Up to\ndate', long: message }
		case 'update_failed':
			return { short: 'Update\nfailed', long: message }
		case 'bad_args':
			return { short: 'Check\nbutton', long: message }
		default:
			return { short: 'Failed', long: message }
	}
}

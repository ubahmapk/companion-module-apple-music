import type { UpdateStatus } from './protocol.js'

/** How long the first press waits for the second. */
export const ARM_MS = 10_000
/** A second press sooner than this is a bounce, or one button doing the action twice. */
export const MIN_GAP_MS = 500
/** A bridge that has not come back by now is not going to by itself. */
export const GIVE_UP_MS = 5 * 60_000

/** Shown in the action's options and in the help: the person pressing may be nowhere near the Mac. */
export const UNATTENDED_RISK =
	'Know the risk if nobody is at that Mac: macOS could block the update or drop the permission to control Music, and the bridge cannot tell that the permission was lost. An update that stops half way needs someone at the Mac. Update one Mac first, then the rest.'

export interface RemoteUpdateEvents {
	/** Something a button or variable shows has changed. */
	changed(): void
	/** The update that was asked for did not happen. */
	failed(message: string): void
}

/**
 * Follows an update asked for from Companion: the two presses, then the bridge installing it,
 * restarting and coming back.
 */
export class RemoteUpdate {
	readonly #events: RemoteUpdateEvents
	#armed: ReturnType<typeof setTimeout> | undefined
	#armedAt = 0
	#waiting: ReturnType<typeof setTimeout> | undefined
	/** The version last asked for, kept after it arrives so a rollback is still reported. */
	#target: string | undefined
	#text = ''

	constructor(events: RemoteUpdateEvents) {
		this.#events = events
	}

	get armed(): boolean {
		return this.#armed !== undefined
	}

	get updating(): boolean {
		return this.#waiting !== undefined
	}

	/** For the `update_status` variable. */
	get text(): string {
		if (this.#armed !== undefined) return 'press again to install'
		return this.#text
	}

	/** One press of the button. Only `send` asks the bridge. */
	press(): 'armed' | 'send' | 'ignore' {
		if (this.updating) return 'ignore'
		if (this.#armed === undefined) {
			this.#armedAt = Date.now()
			this.#armed = setTimeout(() => {
				this.#armed = undefined
				this.#events.changed()
			}, ARM_MS)
			this.#events.changed()
			return 'armed'
		}
		if (Date.now() - this.#armedAt < MIN_GAP_MS) return 'ignore'
		this.#disarm()
		this.#events.changed()
		return 'send'
	}

	/** The bridge agreed to install this version. */
	accepted(version: string): void {
		this.#target = version
		this.#wait(version)
	}

	/** An `update` event. A new connection gets the last one again, so repeats are harmless. */
	event(status: UpdateStatus): void {
		if (status.stage === 'updated') {
			this.#finish(`updated to ${status.version}`)
		} else if (status.stage === 'failed') {
			const ours = this.#target === status.version
			this.#target = undefined
			this.#finish(`failed to install ${status.version}`)
			if (ours) this.#events.failed(status.message ?? 'The update did not work')
		} else if (!this.updating) {
			// Asked for by another press or another Companion.
			this.#target = status.version
			this.#wait(status.version)
		}
	}

	/** The bridge connected, saying which version it is. */
	connected(version: string): void {
		if (this.updating && version === this.#target) this.#finish(`updated to ${version}`)
	}

	/** Forgets everything, for when the connection points somewhere else. */
	reset(): void {
		this.#disarm()
		clearTimeout(this.#waiting)
		this.#waiting = undefined
		this.#target = undefined
		this.#text = ''
	}

	#disarm(): void {
		clearTimeout(this.#armed)
		this.#armed = undefined
	}

	#wait(version: string): void {
		this.#disarm()
		clearTimeout(this.#waiting)
		this.#text = `installing ${version}`
		this.#waiting = setTimeout(() => {
			this.#finish(`no word about ${version}`)
			this.#events.failed('The bridge did not come back after the update. Check that Mac.')
		}, GIVE_UP_MS)
		this.#events.changed()
	}

	#finish(text: string): void {
		clearTimeout(this.#waiting)
		this.#waiting = undefined
		if (this.#text === text) return
		this.#text = text
		this.#events.changed()
	}
}

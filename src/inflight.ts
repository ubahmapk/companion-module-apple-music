/** A button shows "working" only if its action is still running after this long, so quick ones do not flicker. */
export const PENDING_DELAY_MS = 400

/** Actions where a second press while the first is running would do harm, such as Next skipping two songs. */
export const GUARDED_ACTIONS: ReadonlySet<string> = new Set([
	'play',
	'pause',
	'toggle',
	'next',
	'previous',
	'clear',
	'fade_out',
	'mute',
	'shuffle',
	'update_bridge',
])

/**
 * Tracks the actions that are running. It answers two questions: should a new
 * press be ignored because the same action is still running, and which actions
 * have been running long enough to show as working.
 */
export class InFlight {
	readonly #running = new Map<string, number>()
	readonly #shown = new Set<string>()
	readonly #timers = new Map<string, ReturnType<typeof setTimeout>>()
	readonly #changed: () => void
	readonly #delayMs: number

	constructor(changed: () => void, delayMs: number = PENDING_DELAY_MS) {
		this.#changed = changed
		this.#delayMs = delayMs
	}

	/** Starts an action. Returns false when it is guarded and already running: ignore that press. */
	begin(action: string, guarded: boolean): boolean {
		const n = this.#running.get(action) ?? 0
		if (guarded && n > 0) return false
		this.#running.set(action, n + 1)
		if (n === 0) {
			this.#timers.set(
				action,
				setTimeout(() => {
					this.#timers.delete(action)
					if ((this.#running.get(action) ?? 0) > 0) {
						this.#shown.add(action)
						this.#changed()
					}
				}, this.#delayMs),
			)
		}
		return true
	}

	/** Ends an action started with begin. */
	end(action: string): void {
		const n = (this.#running.get(action) ?? 0) - 1
		if (n > 0) {
			this.#running.set(action, n)
			return
		}
		this.#running.delete(action)
		const timer = this.#timers.get(action)
		if (timer !== undefined) {
			clearTimeout(timer)
			this.#timers.delete(action)
		}
		if (this.#shown.delete(action)) this.#changed()
	}

	/** Whether the action has been running long enough to show; `any` matches every action. */
	pending(action: string): boolean {
		return action === 'any' ? this.#shown.size > 0 : this.#shown.has(action)
	}

	/** Drops everything, for when the connection is shut down. */
	stop(): void {
		for (const t of this.#timers.values()) clearTimeout(t)
		this.#timers.clear()
		this.#running.clear()
		this.#shown.clear()
	}
}

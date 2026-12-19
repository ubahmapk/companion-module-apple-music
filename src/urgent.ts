import { AsyncLocalStorage } from 'node:async_hooks'

const scope = new AsyncLocalStorage<boolean>()

/** Runs `work` so that every command it sends is marked urgent (or not). Concurrent actions do not mix. */
export function runUrgent<T>(urgent: boolean, work: () => T): T {
	return scope.run(urgent, work)
}

/** Whether the action now running asked for its commands to go ahead of those waiting. */
export function isUrgent(): boolean {
	return scope.getStore() === true
}

/** Where the newest bridge release is published. The module asks this one address and no other. */
export const LATEST_RELEASE_URL = 'https://api.github.com/repos/ubahmapk/apple-music-bridge/releases/latest'
/** Release links are accepted only when they point into the bridge's own repository. */
const RELEASE_PAGE_PREFIX = 'https://github.com/ubahmapk/apple-music-bridge/'
const REQUEST_TIMEOUT_MS = 10_000

export interface Release {
	/** For example `0.3.0`: no leading `v`. */
	version: string
	/** The release page, for the log. */
	url: string
}

type Parsed = { core: [number, number, number]; pre: string[] }

/** Reads `1.2.3`, `v1.2.3`, `1.2.3-rc.1` and `1.2.3+abc1234`. Build metadata after `+` is ignored. */
export function parseVersion(text: string): Parsed | undefined {
	const m = /^v?(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z.-]+))?(?:\+[0-9A-Za-z.-]+)?$/.exec(text.trim())
	if (!m) return undefined
	return { core: [Number(m[1]), Number(m[2]), Number(m[3])], pre: m[4] ? m[4].split('.') : [] }
}

function comparePre(a: string[], b: string[]): number {
	// A version without a pre-release part is newer than one with it.
	if (a.length === 0 || b.length === 0) return a.length === b.length ? 0 : a.length === 0 ? 1 : -1
	for (let i = 0; i < Math.max(a.length, b.length); i++) {
		const x = a[i]
		const y = b[i]
		if (x === undefined) return -1
		if (y === undefined) return 1
		const xn = /^\d+$/.test(x)
		const yn = /^\d+$/.test(y)
		if (xn && yn) {
			if (Number(x) !== Number(y)) return Number(x) < Number(y) ? -1 : 1
		} else if (xn !== yn) {
			return xn ? -1 : 1 // numbers sort before words
		} else if (x !== y) {
			return x < y ? -1 : 1
		}
	}
	return 0
}

/** Whether `latest` is a newer version than `current`. False when either is not a version. */
export function isNewer(latest: string, current: string): boolean {
	const a = parseVersion(latest)
	const b = parseVersion(current)
	if (!a || !b) return false
	for (let i = 0; i < 3; i++) {
		if (a.core[i] !== b.core[i]) return a.core[i] > b.core[i]
	}
	return comparePre(a.pre, b.pre) > 0
}

/**
 * Asks GitHub for the newest published (not draft, not pre-release) bridge release.
 * Returns undefined when none has been published yet. Throws with a plain message when it cannot tell.
 */
export async function fetchLatestRelease(
	signal: AbortSignal,
	fetchFn: typeof fetch = fetch,
): Promise<Release | undefined> {
	const res = await fetchFn(LATEST_RELEASE_URL, {
		headers: { Accept: 'application/vnd.github+json', 'User-Agent': 'companion-module-apple-music' },
		signal: AbortSignal.any([signal, AbortSignal.timeout(REQUEST_TIMEOUT_MS)]),
	})
	if (res.status === 404) return undefined
	if (!res.ok) throw new Error(`GitHub answered ${String(res.status)}`)
	const body = (await res.json()) as { tag_name?: unknown; html_url?: unknown }
	const tag = typeof body.tag_name === 'string' ? body.tag_name : ''
	const parsed = parseVersion(tag)
	if (!parsed) throw new Error(`GitHub gave a release name that is not a version: "${tag.slice(0, 40)}"`)
	const url = typeof body.html_url === 'string' && body.html_url.startsWith(RELEASE_PAGE_PREFIX) ? body.html_url : ''
	return { version: tag.trim().replace(/^v/, ''), url }
}

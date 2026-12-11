/* eslint-disable n/no-unpublished-import -- tests run only in development */
import { describe, expect, it } from 'vitest'
import { fetchLatestRelease, isNewer, parseVersion } from './update.js'
import { updateValues } from './variables.js'

describe('parseVersion', () => {
	it.each(['0.2.0', 'v0.2.0', '1.10.3-rc.1', '0.2.0+abc1234', '0.2.0+abc1234.dirty'])('reads %s', (v) => {
		expect(parseVersion(v)).toBeDefined()
	})
	it.each(['', 'latest', '1.2', '1.2.3.4', 'v', '1.2.x'])('rejects "%s"', (v) => {
		expect(parseVersion(v)).toBeUndefined()
	})
})

describe('isNewer', () => {
	it.each([
		['0.3.0', '0.2.0', true],
		['0.2.1', '0.2.0', true],
		['1.0.0', '0.9.9', true],
		['0.10.0', '0.9.0', true], // compared as numbers, not text
		['0.2.0', '0.2.0', false],
		['0.2.0', '0.3.0', false],
		['0.2.0', '0.2.0+abc1234', false], // build details do not make it newer
		['0.2.1', '0.2.0+abc1234', true],
		['0.3.0', '0.3.0-rc.1', true], // a release is newer than its own pre-release
		['0.3.0-rc.1', '0.3.0', false],
		['0.3.0-rc.2', '0.3.0-rc.1', true],
		['0.3.0-rc.10', '0.3.0-rc.9', true],
		['v0.3.0', '0.2.0', true],
		['nonsense', '0.2.0', false],
		['0.3.0', 'nonsense', false],
	])('latest %s vs current %s: %s', (latest, current, want) => {
		expect(isNewer(latest, current)).toBe(want)
	})
})

function fakeFetch(status: number, body: unknown): typeof fetch {
	return async () => Promise.resolve(new Response(JSON.stringify(body), { status }))
}

describe('fetchLatestRelease', () => {
	const signal = new AbortController().signal

	it('reads the version and the release page', async () => {
		const r = await fetchLatestRelease(
			signal,
			fakeFetch(200, {
				tag_name: 'v0.3.0',
				html_url: 'https://github.com/ubahmapk/apple-music-bridge/releases/tag/v0.3.0',
			}),
		)
		expect(r).toEqual({
			version: '0.3.0',
			url: 'https://github.com/ubahmapk/apple-music-bridge/releases/tag/v0.3.0',
		})
	})

	it('drops a release link that points somewhere else', async () => {
		const r = await fetchLatestRelease(
			signal,
			fakeFetch(200, { tag_name: 'v0.3.0', html_url: 'https://example.com/x' }),
		)
		expect(r).toEqual({ version: '0.3.0', url: '' })
	})

	it('says nothing is released yet on 404', async () => {
		expect(await fetchLatestRelease(signal, fakeFetch(404, {}))).toBeUndefined()
	})

	it('explains a rate limit or server error', async () => {
		await expect(fetchLatestRelease(signal, fakeFetch(403, {}))).rejects.toThrow('GitHub answered 403')
	})

	it('refuses a release name that is not a version', async () => {
		await expect(fetchLatestRelease(signal, fakeFetch(200, { tag_name: 'nightly' }))).rejects.toThrow('not a version')
	})

	it('sends no identifying details', async () => {
		let seen: RequestInit | undefined
		const f = (async (_url: string, init?: RequestInit) => {
			seen = init
			return Promise.resolve(new Response(JSON.stringify({ tag_name: 'v1.0.0' }), { status: 200 }))
		}) as unknown as typeof fetch
		await fetchLatestRelease(signal, f)
		expect(Object.keys(seen?.headers ?? {}).sort()).toEqual(['Accept', 'User-Agent'])
	})
})

describe('updateValues', () => {
	it('is unknown before the bridge and GitHub have both answered', () => {
		expect(updateValues(undefined, undefined).bridge_update).toBe('unknown')
		expect(updateValues('0.2.0', undefined).bridge_update).toBe('unknown')
		expect(updateValues(undefined, '0.3.0').bridge_update).toBe('unknown')
	})
	it('says yes when a newer bridge exists', () => {
		expect(updateValues('0.2.0+abc1234', '0.3.0')).toEqual({
			bridge_version: '0.2.0+abc1234',
			latest_bridge_version: '0.3.0',
			bridge_update: 'yes',
		})
	})
	it('says no when the bridge is current', () => {
		expect(updateValues('0.3.0', '0.3.0').bridge_update).toBe('no')
	})
})

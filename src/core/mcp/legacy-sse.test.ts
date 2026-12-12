import {
	createLegacySseTransportOptions,
	getLegacySseTransportConstructor,
} from './legacy-sse'

describe('getLegacySseTransportConstructor', () => {
	it('reads a constructable transport from the SDK module namespace', () => {
		const constructor = getLegacySseTransportConstructor()

		expect(constructor).not.toBeNull()
		expect(typeof constructor).toBe('function')
	})
})

describe('createLegacySseTransportOptions', () => {
	it('uses the historical reconnect cap and sends no credentials without a header', () => {
		const options = createLegacySseTransportOptions()

		expect(options.requestInit?.headers).toBeUndefined()
		expect(options.eventSourceInit).toStrictEqual({
			max_retry_time: 5000,
			withCredentials: false,
		})
	})

	it('passes the configured headers through to the request', () => {
		const headers = { Authorization: 'Bearer secret', 'X-Test': '1' }

		const options = createLegacySseTransportOptions({ headers })

		expect(options.requestInit?.headers).toStrictEqual(headers)
	})

	it('enables credentials only when an Authorization header is present', () => {
		expect(
			createLegacySseTransportOptions({ headers: { 'X-Test': '1' } }).eventSourceInit,
		).toStrictEqual({ max_retry_time: 5000, withCredentials: false })
		expect(
			createLegacySseTransportOptions({ headers: { Authorization: 'Bearer x' } }).eventSourceInit,
		).toStrictEqual({ max_retry_time: 5000, withCredentials: true })
	})

	it('lets the caller override the reconnect cap', () => {
		const options = createLegacySseTransportOptions({ maxRetryTimeMs: 1500 })

		expect(options.eventSourceInit).toStrictEqual({
			max_retry_time: 1500,
			withCredentials: false,
		})
	})
})

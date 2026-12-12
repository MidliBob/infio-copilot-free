import { NoStainlessOpenAI, stripStainlessHeaders } from './ollama'

describe('stripStainlessHeaders', () => {
	it('removes x-stainless keys from a plain header record in place', () => {
		const headers: Record<string, unknown> = {
			Accept: 'application/json',
			'x-stainless-lang': 'js',
			'x-stainless-retry-count': '0',
			'x-stainless-timeout': '60',
		}

		stripStainlessHeaders(headers)

		expect(headers).toStrictEqual({ Accept: 'application/json' })
	});

	it('keeps unrelated headers and does not invent new ones', () => {
		const headers: Record<string, unknown> = {
			'content-type': 'application/json',
			authorization: 'Bearer ollama',
		}

		stripStainlessHeaders(headers)

		expect(headers).toStrictEqual({
			'content-type': 'application/json',
			authorization: 'Bearer ollama',
		})
	});

	it('leaves tuple-array headers untouched', () => {
		const headers: Array<[string, string]> = [
			['x-stainless-lang', 'js'],
			['Accept', 'application/json'],
		]

		stripStainlessHeaders(headers)

		expect(headers).toStrictEqual([
			['x-stainless-lang', 'js'],
			['Accept', 'application/json'],
		])
	});

	it('leaves Headers-like objects untouched', () => {
		const headers = {
			get: (name: string): string | null => (name === 'accept' ? 'application/json' : null),
			forEach: (): void => undefined,
		}

		stripStainlessHeaders(headers)

		expect(Object.keys(headers)).toStrictEqual(['get', 'forEach'])
	});

	it('tolerates null, undefined and primitives', () => {
		expect(() => { stripStainlessHeaders(null); }).not.toThrow()
		expect(() => { stripStainlessHeaders(undefined); }).not.toThrow()
		expect(() => { stripStainlessHeaders('x-stainless-lang'); }).not.toThrow()
	});
});

describe('NoStainlessOpenAI', () => {
	const createClient = (): NoStainlessOpenAI =>
		new NoStainlessOpenAI({
			baseURL: 'http://127.0.0.1:11434/v1',
			apiKey: 'ollama',
			dangerouslyAllowBrowser: true,
		})

	it('builds a chat/completions request without Stainless headers', () => {
		const { req, url, timeout } = createClient().buildRequest({
			method: 'post',
			path: '/chat/completions',
			body: { model: 'llama3', messages: [] },
		})

		expect(url).toBe('http://127.0.0.1:11434/v1/chat/completions')
		expect(typeof timeout).toBe('number')
		// JSON.stringify reaches every header value without assuming the
		// HeadersInit shape in the assertion itself.
		const serializedHeaders = JSON.stringify(req.headers)
		expect(serializedHeaders).not.toContain('x-stainless')
		expect(serializedHeaders).toContain('application/json')
		expect(serializedHeaders).toContain('Bearer ollama')
	});

	it('defaults Accept and Content-Type to application/json on top of the parent headers', () => {
		const client = createClient()
		const headers = client.buildRequest({
			method: 'get',
			path: '/models',
		}).req.headers

		expect(headers).toBeDefined()
		// The SDK lower-cases header names while assembling RequestInit.
		const serialized = JSON.stringify(headers)
		expect(serialized).toContain('"accept":"application/json"')
		expect(serialized).toContain('"content-type":"application/json"')
	});
});

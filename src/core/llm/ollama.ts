/**
 * This provider is nearly identical to OpenAICompatibleProvider, but uses a custom OpenAI client
 * (NoStainlessOpenAI) to work around CORS issues specific to Ollama.
 */

import OpenAI from 'openai'
import type { FinalRequestOptions, Headers as OpenAIHeaders } from 'openai/core'

import { LLMModel } from '../../types/llm/model'
import {
	LLMOptions,
	LLMRequestNonStreaming,
	LLMRequestStreaming,
} from '../../types/llm/request'
import {
	LLMResponseNonStreaming,
	LLMResponseStreaming,
} from '../../types/llm/response'

import { describeOllamaNetworkError } from '../../utils/ollama'

import { BaseLLMProvider } from './base'
import { LLMBaseUrlNotSetException } from './exception'
import { OpenAIMessageAdapter } from './openai-message-adapter'

/**
 * Removes the Stainless telemetry headers (x-stainless-*) from a built
 * request's header bag. Ollama's CORS proxy rejects them, which is the whole
 * reason this client exists.
 *
 * The parameter is `unknown` because `RequestInit.headers` is `HeadersInit`:
 * only the plain record the OpenAI client actually materialises carries the
 * keys to strip. For a Headers-like object or an array of [name, value] pairs
 * there is nothing to delete - the previous `Object.keys()` loop found nothing
 * there either - so both shapes are returned untouched.
 */
export function stripStainlessHeaders(headers: unknown): void {
	if (typeof headers !== 'object' || headers === null || Array.isArray(headers)) {
		return
	}
	if ('get' in headers && typeof headers.get === 'function') {
		return
	}
	for (const key of Object.keys(headers)) {
		if (key.startsWith('x-stainless')) {
			Reflect.deleteProperty(headers, key)
		}
	}
}

export class NoStainlessOpenAI extends OpenAI {
	protected defaultHeaders(opts: FinalRequestOptions): OpenAIHeaders {
		// Parent defaults include the Authorization header built from opts.
		const parentHeaders = super.defaultHeaders(opts)
		return {
			...parentHeaders,
			Accept: 'application/json',
			'Content-Type': 'application/json',
		}
	}

	buildRequest<Req>(
		options: FinalRequestOptions<Req>,
		{ retryCount = 0 }: { retryCount?: number } = {},
	): { req: RequestInit; url: string; timeout: number } {
		const req = super.buildRequest(options, { retryCount })
		stripStainlessHeaders(req.req.headers)
		return req
	}
}

export class OllamaProvider implements BaseLLMProvider {
	private adapter: OpenAIMessageAdapter
	private baseUrl: string

	constructor(baseUrl: string) {
		this.adapter = new OpenAIMessageAdapter()
		this.baseUrl = baseUrl
	}

	async generateResponse(
		model: LLMModel,
		request: LLMRequestNonStreaming,
		options?: LLMOptions,
	): Promise<LLMResponseNonStreaming> {
		if (!this.baseUrl) {
			throw new LLMBaseUrlNotSetException(
				'Ollama base URL is missing. Please set it in settings menu.',
			)
		}

		const client = new NoStainlessOpenAI({
			baseURL: `${this.baseUrl}/v1`,
			apiKey: 'ollama',
			dangerouslyAllowBrowser: true,
		})
		try {
			return await this.adapter.generateResponse(client, request, options)
		} catch (error) {
			// turn "Failed to fetch" / 403 into an actionable OLLAMA_ORIGINS hint
			const described = describeOllamaNetworkError(error, this.baseUrl)
			throw described ? new Error(described) : error
		}
	}

	async streamResponse(
		model: LLMModel,
		request: LLMRequestStreaming,
		options?: LLMOptions,
	): Promise<AsyncIterable<LLMResponseStreaming>> {
		if (!this.baseUrl) {
			throw new LLMBaseUrlNotSetException(
				'Ollama base URL is missing. Please set it in settings menu.',
			)
		}

		const client = new NoStainlessOpenAI({
			baseURL: `${this.baseUrl}/v1`,
			apiKey: 'ollama',
			dangerouslyAllowBrowser: true,
		})
		try {
			const stream = await this.adapter.streamResponse(client, request, options)
			return this.withOllamaHints(stream)
		} catch (error) {
			const described = describeOllamaNetworkError(error, this.baseUrl)
			throw described ? new Error(described) : error
		}
	}

	// The streaming fetch fires on first read, so mid-stream failures
	// (the common "Failed to fetch" case) get the same treatment.
	async *withOllamaHints(
		stream: AsyncIterable<LLMResponseStreaming>,
	): AsyncGenerator<LLMResponseStreaming> {
		try {
			for await (const chunk of stream) {
				yield chunk
			}
		} catch (error) {
			const described = describeOllamaNetworkError(error, this.baseUrl)
			throw described ? new Error(described) : error
		}
	}
}

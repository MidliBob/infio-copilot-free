import type {
	ChatCompletion,
	ChatCompletionChunk,
	ChatCompletionMessage,
} from 'openai/resources/chat/completions'

import { OpenAIMessageAdapter } from './openai-message-adapter'

type ReasoningMessage = ChatCompletionMessage & {
	reasoning_content?: unknown
	reasoning?: unknown
}

type ReasoningDelta = ChatCompletionChunk['choices'][number]['delta'] & {
	reasoning_content?: unknown
	reasoning?: unknown
}

function makeNonStreamingResponse(message: ReasoningMessage): ChatCompletion {
	return {
		id: 'cmpl-test',
		created: 1,
		model: 'test-model',
		object: 'chat.completion',
		choices: [
			{
				index: 0,
				finish_reason: 'stop',
				logprobs: null,
				message,
			},
		],
	}
}

function makeStreamingChunk(delta: ReasoningDelta): ChatCompletionChunk {
	return {
		id: 'chunk-test',
		created: 1,
		model: 'test-model',
		object: 'chat.completion.chunk',
		choices: [
			{
				index: 0,
				finish_reason: null,
				delta,
			},
		],
	}
}

function baseMessage(overrides: Partial<ReasoningMessage>): ReasoningMessage {
	return {
		role: 'assistant',
		content: 'answer',
		refusal: null,
		...overrides,
	}
}

describe('OpenAIMessageAdapter reasoning fields', () => {
	it('maps reasoning_content from a non-streaming response', () => {
		const response = OpenAIMessageAdapter.parseNonStreamingResponse(
			makeNonStreamingResponse(baseMessage({ reasoning_content: 'why' })),
		)
		expect(response.choices[0].message.reasoning_content).toBe('why')
	})

	it('prefers reasoning_content over the legacy reasoning key', () => {
		const response = OpenAIMessageAdapter.parseNonStreamingResponse(
			makeNonStreamingResponse(
				baseMessage({ reasoning_content: 'primary', reasoning: 'legacy' }),
			),
		)
		expect(response.choices[0].message.reasoning_content).toBe('primary')
	})

	it('falls back to the legacy reasoning key', () => {
		const response = OpenAIMessageAdapter.parseNonStreamingResponse(
			makeNonStreamingResponse(baseMessage({ reasoning: 'legacy' })),
		)
		expect(response.choices[0].message.reasoning_content).toBe('legacy')
	})

	it('returns null when neither key is present or the value is not a string', () => {
		const missing = OpenAIMessageAdapter.parseNonStreamingResponse(
			makeNonStreamingResponse(baseMessage({})),
		)
		expect(missing.choices[0].message.reasoning_content).toBeNull()

		const malformed = OpenAIMessageAdapter.parseNonStreamingResponse(
			makeNonStreamingResponse(baseMessage({ reasoning_content: 42 })),
		)
		expect(malformed.choices[0].message.reasoning_content).toBeNull()
	})

	it('maps reasoning_content from a streaming chunk', () => {
		const chunk = OpenAIMessageAdapter.parseStreamingResponseChunk(
			makeStreamingChunk({
				role: 'assistant',
				content: 'part',
				reasoning_content: 'why',
			}),
		)
		expect(chunk.choices[0].delta.reasoning_content).toBe('why')
	})
})

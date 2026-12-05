import { chatConversationSchema } from './chat/types'
import { commandSchema } from './command/types'
import { convertDataSchema } from './convert-data/types'
import { modeConfigSchema } from './custom-mode/types'
import { workspaceSchema } from './workspace/types'

const UUID = '123e4567-e89b-12d3-a456-426614174000'
const MD5 = '0123456789abcdef0123456789abcdef'

describe('JSON repository schemas', () => {
	it('accepts a chat conversation and rejects an unknown message role', () => {
		const chat = {
			id: 'chat-1',
			title: 'Title',
			messages: [{ role: 'user' }],
			createdAt: 1,
			updatedAt: 2,
			schemaVersion: 2,
		}
		expect(chatConversationSchema.safeParse(chat).success).toBe(true)
		expect(
			chatConversationSchema.safeParse({
				...chat,
				messages: [{ role: 'system' }],
			}).success,
		).toBe(false)
	})

	it('accepts a command and rejects nodes without a string type', () => {
		const command = {
			id: 'command-1',
			name: 'Command',
			content: { nodes: [{ type: 'text' }] },
			createdAt: 1,
			updatedAt: 2,
			schemaVersion: 1,
		}
		expect(commandSchema.safeParse(command).success).toBe(true)
		expect(
			commandSchema.safeParse({
				...command,
				content: { nodes: [{ type: 42 }] },
			}).success,
		).toBe(false)
	})

	it('accepts a workspace and rejects an unknown content type', () => {
		const workspace = {
			id: 'workspace-1',
			name: 'Workspace',
			content: [{ type: 'tag', content: '#tag' }],
			chatHistory: [{ id: 'chat-1', title: 'Chat' }],
			metadata: {},
			createdAt: 1,
			updatedAt: 2,
			schemaVersion: 1,
		}
		expect(workspaceSchema.safeParse(workspace).success).toBe(true)
		expect(
			workspaceSchema.safeParse({
				...workspace,
				content: [{ type: 'unknown', content: 'x' }],
			}).success,
		).toBe(false)
	})

	it('accepts a custom mode and rejects a group outside the schema', () => {
		const mode = {
			id: UUID,
			slug: 'ask',
			name: 'Ask',
			roleDefinition: 'Answer questions',
			groups: ['read'],
			updatedAt: 1,
			schemaVersion: 1,
		}
		expect(modeConfigSchema.safeParse(mode).success).toBe(true)
		expect(
			modeConfigSchema.safeParse({ ...mode, groups: ['mcp'] }).success,
		).toBe(false)
	})

	it('accepts convert data and rejects an incomplete payload', () => {
		const convertData = {
			id: UUID,
			md5Hash: MD5,
			name: 'Video',
			type: 'CONVERT_VIDEO',
			source: 'https://example.com/video',
			content: '# Transcript',
			createdAt: 1,
			updatedAt: 2,
			schemaVersion: 1,
		}
		expect(convertDataSchema.safeParse(convertData).success).toBe(true)
		expect(
			convertDataSchema.safeParse({ ...convertData, content: '' }).success,
		).toBe(false)
	})
})

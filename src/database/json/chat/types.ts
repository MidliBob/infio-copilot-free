import { z } from 'zod'

import { SerializedChatMessage } from '../../../types/chat'

export const CHAT_SCHEMA_VERSION = 2

/**
 * Message payloads are serialized editor state and provider metadata; the
 * top-level shape is what the JSON repository can check cheaply. The role
 * discriminator is enough to tell user and assistant messages apart.
 */
const serializedChatMessageSchema = z.custom<SerializedChatMessage>(
  (value: unknown) =>
    typeof value === 'object' &&
    value !== null &&
    'role' in value &&
    (value.role === 'user' || value.role === 'assistant'),
)

export const chatConversationSchema = z.object({
  id: z.string(),
  title: z.string(),
  messages: z.array(serializedChatMessageSchema),
  createdAt: z.number(),
  updatedAt: z.number(),
  schemaVersion: z.number(),
  workspace: z.string().optional(),
})

export type ChatConversation = {
  id: string
  title: string
  messages: SerializedChatMessage[]
  createdAt: number
  updatedAt: number
  schemaVersion: number
  workspace?: string // 工作区ID，可选字段用于向后兼容
}

export type ChatConversationMetadata = {
  id: string
  title: string
  updatedAt: number
  schemaVersion: number
  workspace?: string // 工作区ID，可选字段用于向后兼容
}

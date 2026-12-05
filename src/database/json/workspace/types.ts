import { z } from 'zod'

export const WORKSPACE_SCHEMA_VERSION = 1

export const workspaceSchema = z.object({
  id: z.string(),
  name: z.string(),
  content: z.array(
    z.object({
      type: z.enum(['tag', 'folder']),
      content: z.string(),
    }),
  ),
  chatHistory: z.array(
    z.object({
      id: z.string(),
      title: z.string(),
    }),
  ),
  metadata: z.record(z.string(), z.unknown()),
  createdAt: z.number(),
  updatedAt: z.number(),
  schemaVersion: z.number(),
})

export interface WorkspaceContent {
  type: 'tag' | 'folder'
  content: string
}

export interface WorkspaceChatHistory {
  id: string
  title: string
}

export interface Workspace {
  id: string
  name: string
  content: WorkspaceContent[]
  chatHistory: WorkspaceChatHistory[]
  metadata: Record<string, unknown>
  createdAt: number
  updatedAt: number
  schemaVersion: number
}

export interface WorkspaceMetadata {
  id: string
  name: string
  updatedAt: number
  createdAt: number
  schemaVersion: number
} 

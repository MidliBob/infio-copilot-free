import { SerializedLexicalNode } from 'lexical'
import { z } from 'zod'

export const COMMAND_SCHEMA_VERSION = 1

/**
 * Lexical serializes nodes as plain objects with a `type` discriminator; the
 * concrete node shape is version-dependent, so only the discriminator is
 * checked and the SDK-owned `SerializedLexicalNode` type is kept.
 */
const serializedLexicalNodeSchema = z.custom<SerializedLexicalNode>(
  (value: unknown) =>
    typeof value === 'object' &&
    value !== null &&
    'type' in value &&
    typeof value.type === 'string',
)

export const commandSchema = z.object({
  id: z.string(),
  name: z.string(),
  content: z.object({
    nodes: z.array(serializedLexicalNodeSchema),
  }),
  createdAt: z.number(),
  updatedAt: z.number(),
  schemaVersion: z.number(),
})

export type Command = {
  id: string
  name: string
  content: { nodes: SerializedLexicalNode[] }
  createdAt: number
  updatedAt: number
  schemaVersion: number
}

export type CommandMetadata = {
  id: string
  name: string
  schemaVersion: number
}

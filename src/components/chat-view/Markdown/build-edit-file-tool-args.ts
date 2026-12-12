import type { EditFileToolArgs } from '../../../types/apply';

/**
 * Fields carried by both edit-file apply payloads. They are exactly the
 * MarkdownEditFileBlock props minus `type`; keeping them apart from the
 * discriminant lets one builder serve both modes without a cast.
 */
export type EditFileToolFields = {
	filepath?: string;
	content: string;
	startLine?: number;
	endLine?: number;
};

/**
 * Builds the apply payload for a chat edit-file block.
 *
 * The block used to hand `{ type: mode, ... }` to onApply behind a
 * ts-ignore directive, because `mode` was typed as plain `string`: the
 * literal object then matched neither ToolArgs member. Typing the mode as the
 * discriminated union `EditFileToolArgs['type']` and branching on it keeps the
 * payload a valid union member with no cast and no behaviour change - both
 * modes send exactly the fields they sent before, and only `insert_content`
 * selects the line-range insertion path downstream in ChatView's apply
 * mutation.
 */
export function buildEditFileToolArgs(
	mode: EditFileToolArgs['type'],
	fields: EditFileToolFields,
): EditFileToolArgs {
	if (mode === 'insert_content') {
		return { type: 'insert_content', ...fields };
	}
	return { type: 'write_to_file', ...fields };
}

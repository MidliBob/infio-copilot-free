import { buildEditFileToolArgs } from './build-edit-file-tool-args';

describe('buildEditFileToolArgs', () => {
	it('builds a write_to_file payload from the block fields', () => {
		const args = buildEditFileToolArgs('write_to_file', {
			filepath: 'notes/a.md',
			content: 'whole file\n',
			startLine: 1,
			endLine: 1,
		});

		expect(args).toStrictEqual({
			type: 'write_to_file',
			filepath: 'notes/a.md',
			content: 'whole file\n',
			startLine: 1,
			endLine: 1,
		});
	});

	it('builds an insert_content payload that keeps the line range', () => {
		const args = buildEditFileToolArgs('insert_content', {
			filepath: 'notes/a.md',
			content: 'inserted\n',
			startLine: 3,
			endLine: 3,
		});

		expect(args).toStrictEqual({
			type: 'insert_content',
			filepath: 'notes/a.md',
			content: 'inserted\n',
			startLine: 3,
			endLine: 3,
		});
	});

	it('leaves absent fields absent instead of inventing them', () => {
		expect(buildEditFileToolArgs('write_to_file', { content: 'body' })).toStrictEqual({
			type: 'write_to_file',
			content: 'body',
		});
	});

	it('keeps undefined optional fields the component passes explicitly', () => {
		// MarkdownEditFileBlock always passes every field, so the undefined keys
		// must survive - toStrictEqual pins them, unlike toEqual.
		expect(
			buildEditFileToolArgs('write_to_file', {
				filepath: undefined,
				content: 'body',
				startLine: undefined,
				endLine: undefined,
			}),
		).toStrictEqual({
			type: 'write_to_file',
			filepath: undefined,
			content: 'body',
			startLine: undefined,
			endLine: undefined,
		});
	});

	it('does not mutate the field object it receives', () => {
		const fields = { content: 'body' };
		buildEditFileToolArgs('insert_content', fields);

		expect(fields).toStrictEqual({ content: 'body' });
	});
});

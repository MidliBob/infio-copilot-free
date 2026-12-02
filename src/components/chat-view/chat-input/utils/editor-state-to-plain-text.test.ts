import {
	SerializedEditorState,
	SerializedParagraphNode,
	SerializedTextNode,
} from 'lexical'

import { editorStateToPlainText } from './editor-state-to-plain-text'

describe('editorStateToPlainText', () => {
	it('should convert editor state to plain text', () => {
		// The root's children are typed as SerializedLexicalNode; the nodes are
		// built as typed constants instead of asserting the element's type.
		const textNode: SerializedTextNode = {
			detail: 0,
			format: 0,
			mode: 'normal',
			style: '',
			text: 'Hello, world!',
			type: 'text',
			version: 1,
		}
		const paragraph: SerializedParagraphNode = {
			children: [textNode],
			direction: 'ltr',
			format: '',
			indent: 0,
			type: 'paragraph',
			version: 1,
			textFormat: 0,
			textStyle: '',
		}
		const editorState: SerializedEditorState = {
			root: {
				children: [paragraph],
				direction: 'ltr',
				format: '',
				indent: 0,
				type: 'root',
				version: 1,
			},
		}
		const plainText = editorStateToPlainText(editorState)
		expect(plainText).toBe('Hello, world!')
	})
})

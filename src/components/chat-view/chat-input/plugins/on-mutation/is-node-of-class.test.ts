import { ParagraphNode, TextNode, createEditor } from 'lexical'

import { isNodeOfClass } from './is-node-of-class'

function makeTextNode(): TextNode {
	const editor = createEditor()
	let node: TextNode | undefined
	editor.update(() => {
		node = new TextNode('text')
	}, { discrete: true })
	if (node === undefined) {
		throw new Error('Lexical did not create the node')
	}
	return node
}

describe('isNodeOfClass', () => {
	it('accepts an instance of the registered class', () => {
		expect(isNodeOfClass(makeTextNode(), TextNode)).toBe(true)
	})

	it('rejects an instance of a different node class', () => {
		expect(isNodeOfClass(makeTextNode(), ParagraphNode)).toBe(false)
	})

	it('rejects a missing node-map entry', () => {
		expect(isNodeOfClass(undefined, TextNode)).toBe(false)
	})
})

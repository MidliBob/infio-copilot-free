import { SerializedEditorState, SerializedLexicalNode } from 'lexical'

function isSerializedNodeArray(
  value: unknown,
): value is SerializedLexicalNode[] {
  return Array.isArray(value)
}

export function editorStateToPlainText(
  editorState: SerializedEditorState | null,
): string {
  if (editorState === null) {
    return ''
  }
  return lexicalNodeToPlainText(editorState.root)
}

export function lexicalNodeToPlainText(node: SerializedLexicalNode): string {
  if ('children' in node) {
    const children: unknown = node.children
    if (!isSerializedNodeArray(children)) {
      return ''
    }
    return children.map(lexicalNodeToPlainText).join('')
  } else if (node.type === 'linebreak') {
    return '\n'
  } else if ('text' in node && typeof node.text === 'string') {
    return node.text
  }
  return ''
}

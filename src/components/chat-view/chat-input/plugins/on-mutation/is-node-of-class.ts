import type { Klass, LexicalNode } from 'lexical'

/**
 * Narrows an editor node-map entry to the class the mutation listener was
 * registered for. The map itself is keyed by NodeKey and typed as LexicalNode,
 * so the registered class is the only runtime proof available.
 */
export function isNodeOfClass<T extends LexicalNode>(
	node: LexicalNode | undefined,
	nodeClass: Klass<T>,
): node is T {
	return node instanceof nodeClass
}

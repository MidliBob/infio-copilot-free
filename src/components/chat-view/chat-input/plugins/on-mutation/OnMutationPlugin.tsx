import { useLexicalComposerContext } from '@lexical/react/LexicalComposerContext'
import { Klass, LexicalNode, NodeKey, NodeMutation } from 'lexical'
import { useEffect } from 'react'

import { isNodeOfClass } from './is-node-of-class'

export type NodeMutations<T> = Map<NodeKey, { mutation: NodeMutation; node: T }>

export default function OnMutationPlugin<T extends LexicalNode>({
	nodeClass,
	onMutation,
}: {
	nodeClass: Klass<T>
	onMutation: (mutations: NodeMutations<T>) => void
}) {
	const [editor] = useLexicalComposerContext()

	useEffect(() => {
		const removeListener = editor.registerMutationListener(
			nodeClass,
			(mutatedNodes, payload) => {
				const editorState = editor.getEditorState()

				const mutations = new Map<
					NodeKey,
					{ mutation: NodeMutation; node: T }
				>()
				for (const [key, mutation] of mutatedNodes) {
					const node =
						mutation === 'destroyed'
							? payload.prevEditorState._nodeMap.get(key)
							: editorState._nodeMap.get(key)
					// The node map is keyed by NodeKey and is not typed by the
					// registered class; check the runtime class before handing it
					// to a callback that expects T.
					if (isNodeOfClass(node, nodeClass)) {
						mutations.set(key, { mutation, node })
					}
				}

				onMutation(mutations)
			},
		)

		return () => {
			removeListener()
		}
	}, [editor, nodeClass, onMutation])

	return null
}

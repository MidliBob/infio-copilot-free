import type { JSX } from 'react'
import { $generateJSONFromSelectedNodes } from '@lexical/clipboard'
import { BaseSerializedNode } from '@lexical/clipboard/clipboard'
import { useLexicalComposerContext } from '@lexical/react/LexicalComposerContext'
import {
  $getSelection,
  COMMAND_PRIORITY_LOW,
  SELECTION_CHANGE_COMMAND,
} from 'lexical'
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'

import { t } from '../../../../../lang/helpers'
import { type PopoverPosition, computePopoverPosition } from './popover-position'

export default function CreateCommandPopoverPlugin({
  anchorElement,
  contentEditableElement,
  onCreateCommand,
}: {
  anchorElement: HTMLElement | null
  contentEditableElement: HTMLElement | null
  onCreateCommand: (nodes: BaseSerializedNode[]) => void
}): JSX.Element | null {
  const [editor] = useLexicalComposerContext()

  const [popoverPosition, setPopoverPosition] = useState<PopoverPosition | null>(null)
	const [isPopoverOpen, setIsPopoverOpen] = useState(false)

  const popoverRef = useRef<HTMLButtonElement>(null)

  const getSelectedSerializedNodes = useCallback(():
    | BaseSerializedNode[]
    | null => {
    let selectedNodes: BaseSerializedNode[] | null = null
    editor.update(() => {
      const selection = $getSelection()
      if (!selection) return
      selectedNodes = $generateJSONFromSelectedNodes(editor, selection).nodes
      if (selectedNodes.length === 0) return null
    })
    return selectedNodes
  }, [editor])

  const updatePopoverPosition = useCallback(() => {
    if (!anchorElement || !contentEditableElement) return
    const nativeSelection = document.getSelection()
    const range = nativeSelection?.getRangeAt(0)
    if (!range || range.collapsed) {
			setIsPopoverOpen(false)
      return
    }
    if (!contentEditableElement.contains(range.commonAncestorContainer)) {
      setIsPopoverOpen(false)
      return
    }
    const rects = Array.from(range.getClientRects())
    if (rects.length === 0) {
      setIsPopoverOpen(false)
      return
    }
    setPopoverPosition(
      computePopoverPosition({
        anchorRect: anchorElement.getBoundingClientRect(),
        rangeRect: rects[rects.length - 1],
        popoverWidth: popoverRef.current?.offsetWidth ?? 0,
      }),
    )
    setIsPopoverOpen(true)
  }, [anchorElement, contentEditableElement])

  useEffect(() => {
    const removeSelectionChangeListener = editor.registerCommand(
      SELECTION_CHANGE_COMMAND,
      () => {
        updatePopoverPosition()
        return false
      },
      COMMAND_PRIORITY_LOW,
    )
    return () => {
      removeSelectionChangeListener()
    }
  }, [editor, updatePopoverPosition])

  useEffect(() => {
    // Update popover position when the content is cleared
    // (Selection change event doesn't fire in this case)
    if (!isPopoverOpen) return
    const removeTextContentChangeListener = editor.registerTextContentListener(
      () => {
        updatePopoverPosition()
      },
    )
    return () => {
      removeTextContentChangeListener()
    }
  }, [editor, isPopoverOpen, updatePopoverPosition])

  useEffect(() => {
    if (!contentEditableElement) return
    const handleScroll = () => {
      updatePopoverPosition()
    }
    contentEditableElement.addEventListener('scroll', handleScroll)
    return () => {
      contentEditableElement.removeEventListener('scroll', handleScroll)
    }
  }, [contentEditableElement, updatePopoverPosition])

  useLayoutEffect(() => {
    const element = popoverRef.current
    if (element === null || popoverPosition === null) return
    element.style.top = `${String(popoverPosition.top)}px`
    element.style.left = `${String(popoverPosition.left)}px`
  }, [popoverPosition])

  return (
		<button
			ref={popoverRef}
			className={
				isPopoverOpen
					? 'icf-create-command-popover'
					: 'icf-create-command-popover icf-create-command-popover--hidden'
			}
			onClick={() => {
				onCreateCommand(getSelectedSerializedNodes() ?? [])
				setIsPopoverOpen(false)
			}}
		>
			{t('chat.input.createCommand')}
		</button>
  )
}

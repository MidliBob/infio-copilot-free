/**
 * @jest-environment jsdom
 */
import { act } from 'react'

import { click, render } from '../../../../../test-utils/render'

type MockDisposer = () => undefined

type EditorStub = {
	registerCommand: jest.Mock<MockDisposer, [unknown, () => boolean, number]>
	registerTextContentListener: jest.Mock<MockDisposer, [() => undefined]>
	update: jest.Mock<undefined, [() => undefined]>
}

const mockSelection = { marker: 'selection' }
const mockSelectedNodes: unknown[] = []
const mockGenerateJSON = jest.fn<{ nodes: unknown[] }, [unknown, unknown]>(() => ({ nodes: mockSelectedNodes }))
const mockEditor: EditorStub = {
	registerCommand: jest.fn<MockDisposer, [unknown, () => boolean, number]>(),
	registerTextContentListener: jest.fn<MockDisposer, [() => undefined]>(),
	update: jest.fn<undefined, [() => undefined]>((callback) => {
		callback()
	}),
}
const mockCommandDisposer: MockDisposer = jest.fn()
const mockTextDisposer: MockDisposer = jest.fn()

// Factories only dereference the mock-prefixed bindings lazily (registerCommand
// returns a disposer later; $getSelection/$generateJSON run on selection/click).
jest.mock('@lexical/react/LexicalComposerContext', () => ({
	useLexicalComposerContext: () => [mockEditor],
}))

jest.mock('lexical', () => ({
	$getSelection: () => mockSelection,
	COMMAND_PRIORITY_LOW: 0,
	SELECTION_CHANGE_COMMAND: 'SELECTION_CHANGE_COMMAND',
}))

jest.mock('@lexical/clipboard', () => ({
	$generateJSONFromSelectedNodes: (...args: [unknown, unknown]) => mockGenerateJSON(...args),
}))

import CreateCommandPopoverPlugin from './CreateCommandPopoverPlugin'

const SELECTION_CHANGE = 'SELECTION_CHANGE_COMMAND'
const ANCHOR_RECT = { top: 100, left: 50 }

let anchor: HTMLDivElement
let contentEditable: HTMLDivElement
let contentText: Text
let outsideText: Text

function createSelectionRange(start: number, end: number, text: Text): Range {
	const selection = document.getSelection()
	if (!selection) {
		throw new Error('jsdom selection is unavailable')
	}
	selection.removeAllRanges()
	const range = document.createRange()
	range.setStart(text, start)
	range.setEnd(text, end)
	selection.addRange(range)
	const liveRange = selection.getRangeAt(0)
	// jsdom has no layout: give the range the client rects a browser would.
	Object.defineProperty(liveRange, 'getClientRects', {
		value: () => [{ right: 260, bottom: 120 }],
		configurable: true,
	})
	return liveRange
}

function stubRects(range: Range, rects: Array<{ right: number; bottom: number }>): void {
	Object.defineProperty(range, 'getClientRects', { value: () => rects, configurable: true })
}

function stubPopoverWidth(button: Element, width: number): void {
	Object.defineProperty(button, 'offsetWidth', { value: width, configurable: true })
}

function selectionChangeHandler(): (() => boolean) | undefined {
	const call = mockEditor.registerCommand.mock.calls.find(([command]) => command === SELECTION_CHANGE)
	return call?.[1]
}

function textContentHandler(): (() => void) | undefined {
	const call = mockEditor.registerTextContentListener.mock.calls[0]
	return call[0]
}

function fireSelectionChange(): void {
	const handler = selectionChangeHandler()
	if (!handler) {
		throw new Error('selection change handler was not registered')
	}
	act(() => {
		handler()
	})
}

function mountPopover(onCreateCommand: jest.Mock = jest.fn()) {
	const view = render(
		<CreateCommandPopoverPlugin
			anchorElement={anchor}
			contentEditableElement={contentEditable}
			onCreateCommand={onCreateCommand}
		/>,
	)
	const button = view.container.querySelector('button')
	if (!button) {
		throw new Error('popover button was not rendered')
	}
	return { ...view, button, onCreateCommand }
}

describe('CreateCommandPopoverPlugin', () => {
	beforeEach(() => {
		jest.clearAllMocks()
		mockSelectedNodes.length = 0
		mockSelectedNodes.push({ type: 'text', text: 'hello' })
		mockEditor.registerCommand.mockReturnValue(mockCommandDisposer)
		mockEditor.registerTextContentListener.mockReturnValue(mockTextDisposer)

		anchor = document.createElement('div')
		Object.defineProperty(anchor, 'getBoundingClientRect', {
			value: () => ANCHOR_RECT,
			configurable: true,
		})
		contentEditable = document.createElement('div')
		contentEditable.setAttribute('contenteditable', 'true')
		contentText = document.createTextNode('hello world')
		contentEditable.appendChild(contentText)
		outsideText = document.createTextNode('outside text')
		document.body.append(anchor, contentEditable, outsideText)
	})

	afterEach(() => {
		document.getSelection()?.removeAllRanges()
		anchor.remove()
		contentEditable.remove()
		outsideText.remove()
	})

	it('renders hidden with the create-command label and registers the selection listener', () => {
		const { button, unmount } = mountPopover()

		expect(button.textContent).toBe('Create Command')
		expect(button.className).toBe('icf-create-command-popover icf-create-command-popover--hidden')
		expect(button.style.top).toBe('')
		expect(button.style.left).toBe('')
		expect(mockEditor.registerCommand).toHaveBeenCalledWith(SELECTION_CHANGE, expect.any(Function), 0)
		expect(mockEditor.registerTextContentListener).not.toHaveBeenCalled()

		unmount()
	})

	it('shows the popover at the caret and writes top/left through the ref effect', () => {
		const { button, unmount } = mountPopover()
		stubPopoverWidth(button, 120)
		createSelectionRange(0, 5, contentText)

		fireSelectionChange()

		expect(button.className).toBe('icf-create-command-popover')
		// anchorRect {top:100,left:50}, caret right 260 / bottom 120 → left = 260-50,
		// top = 120-100+4. The values come from computePopoverPosition.
		expect(button.style.top).toBe('24px')
		expect(button.style.left).toBe('210px')
		expect(button.getAttribute('style')).not.toContain('--hidden')

		unmount()
	})

	it('clamps the popover to one popover width plus padding near the left edge', () => {
		const { button, unmount } = mountPopover()
		stubPopoverWidth(button, 120)
		const range = createSelectionRange(0, 5, contentText)
		stubRects(range, [{ right: 12, bottom: 120 }])

		fireSelectionChange()

		// ideal left = 12 - 50 = -38, clamped to 120 + 8.
		expect(button.style.top).toBe('24px')
		expect(button.style.left).toBe('128px')

		unmount()
	})

	it('hides the popover when the selection collapses', () => {
		const { button, unmount } = mountPopover()
		stubPopoverWidth(button, 120)
		createSelectionRange(0, 5, contentText)
		fireSelectionChange()
		expect(button.className).toBe('icf-create-command-popover')

		createSelectionRange(0, 0, contentText)
		fireSelectionChange()

		expect(button.className).toBe('icf-create-command-popover icf-create-command-popover--hidden')

		unmount()
	})

	it('hides the popover when the selection leaves the editor content', () => {
		const { button, unmount } = mountPopover()
		stubPopoverWidth(button, 120)
		createSelectionRange(0, 5, contentText)
		fireSelectionChange()
		expect(button.className).toBe('icf-create-command-popover')

		createSelectionRange(0, 4, outsideText)
		fireSelectionChange()

		expect(button.className).toBe('icf-create-command-popover icf-create-command-popover--hidden')

		unmount()
	})

	it('hides the popover when the browser reports no client rects', () => {
		const { button, unmount } = mountPopover()
		stubPopoverWidth(button, 120)
		const range = createSelectionRange(0, 5, contentText)
		fireSelectionChange()
		expect(button.className).toBe('icf-create-command-popover')

		stubRects(range, [])
		fireSelectionChange()

		expect(button.className).toBe('icf-create-command-popover icf-create-command-popover--hidden')

		unmount()
	})

	it('recomputes the position on scroll while the popover is open', () => {
		const { button, unmount } = mountPopover()
		stubPopoverWidth(button, 120)
		const range = createSelectionRange(0, 5, contentText)
		fireSelectionChange()
		expect(button.style.left).toBe('210px')

		stubRects(range, [{ right: 300, bottom: 150 }])
		act(() => {
			contentEditable.dispatchEvent(new Event('scroll'))
		})

		// left = 300-50, top = (150-100)+4.
		expect(button.style.top).toBe('54px')
		expect(button.style.left).toBe('250px')

		unmount()
	})

	it('re-positions (and hides) through the text-content listener registered while open', () => {
		const { button, unmount } = mountPopover()
		stubPopoverWidth(button, 120)
		const range = createSelectionRange(0, 5, contentText)
		fireSelectionChange()
		expect(button.className).toBe('icf-create-command-popover')
		expect(mockEditor.registerTextContentListener).toHaveBeenCalledTimes(1)

		const handler = textContentHandler()
		expect(handler).toBeDefined()

		stubRects(range, [{ right: 200, bottom: 130 }])
		act(() => {
			handler?.()
		})
		// left = 200-50, top = (130-100)+4.
		expect(button.style.top).toBe('34px')
		expect(button.style.left).toBe('150px')

		// Content cleared: the selection collapses, but no selection-change event
		// fires; the text-content listener is what hides the popover here.
		createSelectionRange(0, 0, contentText)
		act(() => {
			handler?.()
		})
		expect(button.className).toBe('icf-create-command-popover icf-create-command-popover--hidden')

		unmount()
	})

	it('calls onCreateCommand with the selected serialized nodes and closes on click', () => {
		const { button, onCreateCommand, unmount } = mountPopover()
		stubPopoverWidth(button, 120)
		createSelectionRange(0, 5, contentText)
		fireSelectionChange()

		click(button)

		expect(mockGenerateJSON).toHaveBeenCalledWith(mockEditor, mockSelection)
		expect(onCreateCommand).toHaveBeenCalledTimes(1)
		expect(onCreateCommand).toHaveBeenCalledWith([{ type: 'text', text: 'hello' }])
		expect(button.className).toBe('icf-create-command-popover icf-create-command-popover--hidden')

		unmount()
	})

	it('passes an empty node list when nothing is selected', () => {
		mockSelectedNodes.length = 0
		const { button, onCreateCommand, unmount } = mountPopover()

		click(button)

		expect(onCreateCommand).toHaveBeenCalledWith([])

		unmount()
	})

	it('tears down its listeners on unmount', () => {
		const removeScrollListener = jest.spyOn(contentEditable, 'removeEventListener')
		const { button, unmount } = mountPopover()
		stubPopoverWidth(button, 120)
		createSelectionRange(0, 5, contentText)
		fireSelectionChange()

		unmount()

		expect(mockCommandDisposer).toHaveBeenCalledTimes(1)
		expect(mockTextDisposer).toHaveBeenCalledTimes(1)
		expect(removeScrollListener).toHaveBeenCalledWith('scroll', expect.any(Function))
	})
})

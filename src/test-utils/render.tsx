import type { ReactElement } from 'react'
import { act } from 'react'
import { type Root, createRoot } from 'react-dom/client'

export type RenderResult = {
	container: HTMLDivElement
	unmount: () => void
}

/**
 * Mounts a React element into a container attached to document.body.
 *
 * Component suites run under `@jest-environment jsdom` (see the docblock of
 * each suite). Rendering through createRoot+act keeps DOM assertions honest
 * without adding a testing library: the suite gets the real element tree and
 * unmounts it in afterEach.
 */
export function render(element: ReactElement): RenderResult {
	const container = document.createElement('div')
	document.body.appendChild(container)
	const root: Root = createRoot(container)
	act(() => {
		root.render(element)
	})
	return {
		container,
		unmount: () => {
			act(() => {
				root.unmount()
			})
			container.remove()
		},
	}
}

/** Dispatches a bubbling click, wrapped in act() so React state updates flush. */
export function click(element: Element): void {
	act(() => {
		element.dispatchEvent(new MouseEvent('click', { bubbles: true }))
	})
}

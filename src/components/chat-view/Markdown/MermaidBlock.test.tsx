/**
 * @jest-environment jsdom
 */
import mermaid from 'mermaid'
import { act } from 'react'

import { PREVIEW_VIEW_TYPE } from '../../../constants'
import { click, render } from '../../../test-utils/render'
import { logger } from '../../../utils/logger'

jest.mock('mermaid', () => ({
	__esModule: true,
	default: {
		initialize: jest.fn(),
		parse: jest.fn(),
		render: jest.fn(),
	},
}))

// PreviewView extends the real Obsidian View; keep the component's import
// resolvable without pulling the Obsidian runtime into jsdom.
jest.mock('../../../PreviewView', () => ({
	__esModule: true,
	PreviewView: class {},
}))

const mockSetViewState = jest.fn<Promise<void>, [unknown]>(() => Promise.resolve())
const mockApp = {
	workspace: {
		getLeavesOfType: jest.fn<unknown[], [string]>(() => []),
		getLeaf: jest.fn(() => ({ setViewState: mockSetViewState })),
	},
}
const mockDarkMode = { isDarkMode: false }
const mockWriteText = jest.fn<Promise<void>, [string]>(() => Promise.resolve())

// Factories only dereference these mock-prefixed bindings lazily (inside
// useApp()/useDarkModeContext() calls during render), so hoisting is safe.
jest.mock('../../../contexts/AppContext', () => ({ useApp: () => mockApp }))
jest.mock('../../../contexts/DarkModeContext', () => ({ useDarkModeContext: () => mockDarkMode }))
jest.mock('../../../utils/logger')

import { MemoizedMermaidBlock } from './MermaidBlock'

const mermaidMock = jest.mocked(mermaid)
const loggerMock = jest.mocked(logger)

const CODE = 'graph TD\n  A --> B'
const SVG = '<svg xmlns="http://www.w3.org/2000/svg"><text>diagram</text></svg>'

async function flushDebounce(): Promise<void> {
	await act(async () => {
		jest.advanceTimersByTime(500)
		for (let i = 0; i < 8; i += 1) {
			await Promise.resolve()
		}
	})
}

describe('MermaidBlock', () => {
	beforeEach(() => {
		jest.useFakeTimers()
		jest.clearAllMocks()
		mockDarkMode.isDarkMode = false
		mockApp.workspace.getLeavesOfType.mockReturnValue([])
		mockApp.workspace.getLeaf.mockReturnValue({ setViewState: mockSetViewState })
		mermaidMock.parse.mockResolvedValue({ diagramType: 'flowchart', config: {} })
		mermaidMock.render.mockResolvedValue({ svg: SVG, diagramType: 'flowchart' })
		Object.defineProperty(navigator, 'clipboard', {
			value: { writeText: mockWriteText },
			configurable: true,
		})
	})

	afterEach(() => {
		jest.clearAllTimers()
		jest.useRealTimers()
	})

	it('shows the loading state, then renders the parsed SVG after the debounce', async () => {
		const { container, unmount } = render(<MemoizedMermaidBlock code={CODE} />)

		// The toolbar's copy icon is also an <svg>; the diagram is the non-lucide one.
		expect(container.querySelector('svg:not(.lucide)')).toBeNull()
		expect(container.querySelector('.mermaid-toolbar')).not.toBeNull()
		expect(container.textContent.length).toBeGreaterThan(0)

		await flushDebounce()

		const svg = container.querySelector('svg:not(.lucide)')
		expect(svg).not.toBeNull()
		expect(svg?.textContent).toBe('diagram')
		expect(mermaidMock.parse).toHaveBeenCalledWith(CODE)
		expect(mermaidMock.render).toHaveBeenCalledWith(expect.stringMatching(/^mermaid-/), CODE)
		expect(mermaidMock.initialize).toHaveBeenCalledWith(
			expect.objectContaining({
				startOnLoad: false,
				securityLevel: 'loose',
				theme: 'default',
			}),
		)
		// themeVariables is typed `any` upstream (mermaid's MermaidConfig); read
		// the serialized call instead of touching an any-typed property.
		const initJson = JSON.stringify(mermaidMock.initialize.mock.calls[0][0])
		expect(initJson).toContain('"background":"#ffffff"')
		expect(initJson).toContain('"fontSize":"16px"')
		expect(container.querySelector('.codicon-warning')).toBeNull()

		unmount()
	})

	it('renders the error state with the message and the source when parsing fails', async () => {
		mermaidMock.parse.mockRejectedValue(new Error('Parse error on line 2'))

		const { container, unmount } = render(<MemoizedMermaidBlock code={CODE} />)
		await flushDebounce()

		expect(mermaidMock.render).not.toHaveBeenCalled()
		expect(container.querySelector('svg')).toBeNull()
		expect(loggerMock.warn).toHaveBeenCalledWith('Mermaid parse/render failed:', expect.any(Error))
		// Collapsed by default: the message and the source are not in the DOM yet.
		expect(container.textContent).not.toContain('Parse error on line 2')

		const header = container.querySelector('.codicon-warning')
		expect(header).not.toBeNull()
		if (header) {
			click(header)
		}

		expect(container.textContent).toContain('Parse error on line 2')
		expect(container.querySelector('code.language-mermaid')?.textContent).toBe(CODE)

		if (header) {
			click(header)
		}
		expect(container.textContent).not.toContain('Parse error on line 2')

		unmount()
	})

	it('falls back to a generic message when the rejection is not an Error', async () => {
		// The catch clause takes `unknown` (the old code read err.message and
		// crashed on a null rejection); this pins the error-extraction guard.
		mermaidMock.render.mockRejectedValue(null)

		const { container, unmount } = render(<MemoizedMermaidBlock code={CODE} />)
		await flushDebounce()

		expect(loggerMock.warn).toHaveBeenCalledWith('Mermaid parse/render failed:', null)
		const header = container.querySelector('.codicon-warning')
		expect(header).not.toBeNull()
		if (header) {
			click(header)
		}
		expect(container.textContent).toContain('Failed to render Mermaid diagram')

		unmount()
	})

	it('uses the dark theme when the dark-mode context is active', async () => {
		mockDarkMode.isDarkMode = true

		const { container, unmount } = render(<MemoizedMermaidBlock code={CODE} />)
		await flushDebounce()

		expect(mermaidMock.initialize).toHaveBeenCalledWith(expect.objectContaining({ theme: 'dark' }))
		expect(JSON.stringify(mermaidMock.initialize.mock.calls[0][0])).toContain('"background":"#202020"')

		const svg = container.querySelector('svg:not(.lucide)')
		expect(svg).not.toBeNull()
		if (svg) {
			click(svg)
		}

		expect(mockSetViewState).toHaveBeenCalledTimes(1)
		const payload = mockSetViewState.mock.calls[0][0]
		expect(payload).toMatchObject({ type: PREVIEW_VIEW_TYPE, active: true })
		const payloadJson = JSON.stringify(payload)
		expect(payloadJson).toContain('"title":"Mermaid diagram preview"')
		expect(payloadJson).toContain('background-color: #202020')
		expect(payloadJson).toContain('<svg')

		unmount()
	})

	it('opens the preview tab with the rendered SVG and the light background on click', async () => {
		const { container, unmount } = render(<MemoizedMermaidBlock code={CODE} />)
		await flushDebounce()

		const svg = container.querySelector('svg:not(.lucide)')
		expect(svg).not.toBeNull()
		if (svg) {
			click(svg)
		}

		expect(mockApp.workspace.getLeavesOfType).toHaveBeenCalledWith(PREVIEW_VIEW_TYPE)
		expect(mockApp.workspace.getLeaf).toHaveBeenCalledWith(true)
		expect(mockSetViewState).toHaveBeenCalledTimes(1)
		const payload = mockSetViewState.mock.calls[0][0]
		expect(payload).toMatchObject({ type: PREVIEW_VIEW_TYPE, active: true })
		const payloadJson = JSON.stringify(payload)
		expect(payloadJson).toContain('"title":"Mermaid diagram preview"')
		expect(payloadJson).toContain('background-color: #ffffff')
		expect(payloadJson).toContain('<svg')

		unmount()
	})

	it('copies a fenced mermaid block from the toolbar', async () => {
		const { container, unmount } = render(<MemoizedMermaidBlock code={CODE} />)
		await flushDebounce()

		const copyButton = container.querySelector('.mermaid-toolbar-btn')
		expect(copyButton).not.toBeNull()
		expect(container.querySelector('.mermaid-toolbar-btn svg.lucide-copy')).not.toBeNull()

		if (copyButton) {
			await act(async () => {
				copyButton.dispatchEvent(new MouseEvent('click', { bubbles: true }))
				await Promise.resolve()
			})
		}

		expect(mockWriteText).toHaveBeenCalledTimes(1)
		expect(mockWriteText).toHaveBeenCalledWith('```mermaid\n' + CODE + '\n```')

		unmount()
	})
})

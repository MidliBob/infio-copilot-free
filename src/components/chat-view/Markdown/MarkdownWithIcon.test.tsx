/**
 * @jest-environment jsdom
 */
import { render } from '../../../test-utils/render'

jest.mock('./RawMarkdownBlock', () => ({
	__esModule: true,
	default: ({ className }: { className?: string }) => (
		<div data-testid="raw-markdown" data-classname={className ?? 'component-default'} />
	),
}))

import MarkdownWithIcons from './MarkdownWithIcon'

describe('MarkdownWithIcons', () => {
	it('passes the className through to the wrapper and the markdown block', () => {
		const { container, unmount } = render(
			<MarkdownWithIcons
				markdownContent="hello"
				finish={false}
				className="icf-markdown icf-attempt-completion"
				iconName="attempt_completion"
			/>,
		)

		expect(container.firstElementChild?.className).toBe('icf-markdown icf-attempt-completion')
		expect(container.querySelector('[data-testid="raw-markdown"]')?.getAttribute('data-classname')).toBe(
			'icf-markdown icf-attempt-completion',
		)

		unmount()
	})

	it('does not render an "undefined" class when className is omitted', () => {
		const { container, unmount } = render(
			<MarkdownWithIcons markdownContent="hello" finish={false} iconName="attempt_completion" />,
		)

		expect(container.firstElementChild?.className).toBe('')
		expect(container.innerHTML).not.toContain('undefined')

		unmount()
	})

	it('leaves the markdown block to its own default class when className is omitted', () => {
		const { container, unmount } = render(<MarkdownWithIcons markdownContent="hello" finish={false} />)

		expect(container.querySelector('[data-testid="raw-markdown"]')?.getAttribute('data-classname')).toBe(
			'component-default',
		)

		unmount()
	})
})

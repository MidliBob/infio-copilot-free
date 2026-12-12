/**
 * @jest-environment jsdom
 */
import { render } from '../../../test-utils/render'
import { ApplyStatus } from '../../../types/apply'

jest.mock('../../../contexts/DarkModeContext', () => ({
	useDarkModeContext: () => ({ isDarkMode: false }),
}))

jest.mock('./SyntaxHighlighterWrapper', () => ({
	MemoizedSyntaxHighlighterWrapper: ({ children }: { children: string }) => <pre>{children}</pre>,
}))

import MarkdownApplyDiffBlock from './MarkdownApplyDiffBlock'

describe('MarkdownApplyDiffBlock', () => {
	it('styles the apply button through the shared class instead of an inline style', () => {
		const { container, unmount } = render(
			<MarkdownApplyDiffBlock
				applyStatus={ApplyStatus.Idle}
				onApply={jest.fn()}
				mode="apply_diff"
				path="notes/a.md"
				diff="--- a\n+++ b"
				finish={true}
			/>,
		)

		const button = container.querySelector('button.icf-apply-action')
		expect(button).not.toBeNull()
		expect(button?.getAttribute('style')).toBeNull()

		unmount()
	})
})

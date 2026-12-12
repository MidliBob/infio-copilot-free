/**
 * @jest-environment jsdom
 */
import { click, render } from '../../test-utils/render'

import FileReadResults from './FileReadResults'

describe('FileReadResults', () => {
	it('renders the expandable list through the shared result-list class', () => {
		const { container, unmount } = render(<FileReadResults fileContents={[]} />)

		expect(container.querySelector('.icf-result-list')).toBeNull()
		const trigger = container.querySelector('.icf-file-read-results__trigger')
		expect(trigger).not.toBeNull()

		if (trigger !== null) {
			click(trigger)
		}

		const list = container.querySelector('.icf-result-list')
		expect(list).not.toBeNull()
		expect(list?.getAttribute('style')).toBeNull()

		unmount()
	})
})

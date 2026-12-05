import type { SelectSourceInsight } from '../../schema'

import { filterInsightsLocally } from './insight-manager'

function makeInsight(overrides: Partial<SelectSourceInsight>): SelectSourceInsight {
	return {
		id: 1,
		insight_type: 'summary',
		insight: 'Alpha',
		source_type: 'document',
		source_path: 'note.md',
		source_mtime: 0,
		embedding: [],
		created_at: new Date(0),
		updated_at: new Date(0),
		...overrides,
	}
}

describe('filterInsightsLocally', () => {
	it('matches the insight text and the type case-insensitively', () => {
		const alpha = makeInsight({ id: 1, insight: 'Alpha', insight_type: 'summary' })
		const beta = makeInsight({ id: 2, insight: 'Beta', insight_type: 'code' })

		expect(filterInsightsLocally([alpha, beta], 'ALPHA')).toEqual([alpha])
		expect(filterInsightsLocally([alpha, beta], 'sum')).toEqual([alpha])
		expect(filterInsightsLocally([alpha, beta], 'missing')).toEqual([])
	})

	it('filters by insight type', () => {
		const summary = makeInsight({ id: 1, insight_type: 'summary' })
		const code = makeInsight({ id: 2, insight_type: 'code' })

		expect(
			filterInsightsLocally([summary, code], 'a', { insightTypes: ['code'] }),
		).toEqual([code])
	})

	it('filters by source type', () => {
		const document = makeInsight({ id: 1, source_type: 'document' })
		const tag = makeInsight({ id: 2, source_type: 'tag' })

		expect(
			filterInsightsLocally([document, tag], 'a', { sourceTypes: ['tag'] }),
		).toEqual([tag])
	})

	it('applies type, source and limit filters together', () => {
		const keep = makeInsight({ id: 1, insight_type: 'summary', source_type: 'document' })
		const wrongType = makeInsight({ id: 2, insight_type: 'code', source_type: 'document' })
		const wrongSource = makeInsight({ id: 3, insight_type: 'summary', source_type: 'tag' })

		expect(
			filterInsightsLocally([keep, wrongType, wrongSource], 'a', {
				insightTypes: ['summary'],
				sourceTypes: ['document'],
				limit: 1,
			}),
		).toEqual([keep])
	})
})

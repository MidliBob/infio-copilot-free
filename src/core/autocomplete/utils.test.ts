import { enumKeys } from './utils'

describe('enumKeys', () => {
	it('returns string keys and skips numeric keys', () => {
		expect(enumKeys({ 0: 'zero', name: 'value', 2: 'two' })).toEqual(['name'])
	})

	it('preserves the object key order', () => {
		expect(enumKeys({ first: 1, second: 2, third: 3 })).toEqual([
			'first',
			'second',
			'third',
		])
	})
})

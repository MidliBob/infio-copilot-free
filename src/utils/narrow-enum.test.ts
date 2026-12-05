import { narrowEnumValue } from './narrow-enum'

type Mention = 'none' | 'current-file' | 'vault'

const MENTIONS: readonly Mention[] = ['none', 'current-file', 'vault']

describe('narrowEnumValue', () => {
	it('returns the matching member', () => {
		expect(narrowEnumValue('vault', MENTIONS, 'none')).toBe('vault')
		expect(narrowEnumValue('current-file', MENTIONS, 'none')).toBe('current-file')
	})

	it('falls back for values outside the enum', () => {
		expect(narrowEnumValue('other', MENTIONS, 'none')).toBe('none')
		expect(narrowEnumValue('', MENTIONS, 'current-file')).toBe('current-file')
	})

	it('does not match by prefix or case', () => {
		expect(narrowEnumValue('vau', MENTIONS, 'none')).toBe('none')
		expect(narrowEnumValue('Vault', MENTIONS, 'none')).toBe('none')
	})
})

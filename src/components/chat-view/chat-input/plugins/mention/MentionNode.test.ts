import { parseSerializedMentionable } from './MentionNode'

describe('parseSerializedMentionable', () => {
	it('parses a serialized mentionable', () => {
		expect(parseSerializedMentionable('{"type":"file","file":{}}')).toEqual({
			type: 'file',
			file: {},
		})
	})

	it('returns null when the attribute is absent', () => {
		expect(parseSerializedMentionable(null)).toBeNull()
	})

	it('returns null for unparsable JSON instead of throwing', () => {
		expect(parseSerializedMentionable('{not json')).toBeNull()
	})

	it('returns null for JSON that is not a mentionable', () => {
		expect(parseSerializedMentionable('{}')).toBeNull()
		expect(parseSerializedMentionable('42')).toBeNull()
		expect(parseSerializedMentionable('null')).toBeNull()
		expect(parseSerializedMentionable('{"type":42}')).toBeNull()
	})
})

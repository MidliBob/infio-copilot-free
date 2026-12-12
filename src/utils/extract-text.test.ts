import {
	addLineNumbers,
	everyLineHasLineNumbers,
	stripLineNumbers,
} from './extract-text';

describe('addLineNumbers', () => {
	it('prefixes each line from 1 by default', () => {
		expect(addLineNumbers('alpha\nbeta')).toBe('1 | alpha\n2 | beta');
	});

	it('aligns numbers to the widest one when starting later', () => {
		expect(addLineNumbers('alpha\nbeta', 9)).toBe(' 9 | alpha\n10 | beta');
	});

	it('numbers a single empty line', () => {
		expect(addLineNumbers('')).toBe('1 | ');
	});
});

describe('everyLineHasLineNumbers', () => {
	it('accepts fully numbered content', () => {
		expect(everyLineHasLineNumbers('1 | alpha\n2 | beta')).toBe(true);
		expect(everyLineHasLineNumbers(' 9 | alpha\n10 | beta')).toBe(true);
	});

	it('accepts CRLF content', () => {
		expect(everyLineHasLineNumbers('1 | alpha\r\n2 | beta')).toBe(true);
	});

	it('rejects content without numbers', () => {
		expect(everyLineHasLineNumbers('alpha\nbeta')).toBe(false);
		expect(everyLineHasLineNumbers('')).toBe(false);
	});

	it('rejects mixed numbered and plain lines', () => {
		expect(everyLineHasLineNumbers('1 | alpha\nbeta')).toBe(false);
	});

	it('rejects the double-pipe separator', () => {
		expect(everyLineHasLineNumbers('1 || alpha')).toBe(false);
	});
});

describe('stripLineNumbers', () => {
	it('removes prefixes in plain text and keeps the line ending', () => {
		expect(stripLineNumbers('1 | alpha\n2 | beta')).toBe('alpha\nbeta');
		expect(stripLineNumbers('1 | alpha\r\n2 | beta')).toBe('alpha\r\nbeta');
	});

	it('strips a single separating space, leaving extra spaces as content', () => {
		expect(stripLineNumbers('1 |   indented')).toBe('  indented');
	});

	it('keeps lines that are not numbered', () => {
		expect(stripLineNumbers('alpha\n2 | beta')).toBe('alpha\nbeta');
	});

	it('preserves content that starts with a pipe character', () => {
		expect(stripLineNumbers('1 | || keep')).toBe('|| keep');
		expect(stripLineNumbers('1 || keep')).toBe('1 || keep');
	});

	it('leaves an unnumbered multi-line block untouched', () => {
		const content = 'alpha\nbeta\ngamma';

		expect(stripLineNumbers(content)).toBe(content);
	});
});

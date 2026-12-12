import { formatSliderValue } from './slider-value';

describe('formatSliderValue', () => {
	it('renders the bare number when there is no suffix', () => {
		expect(formatSliderValue(120)).toBe('120');
		expect(formatSliderValue(0)).toBe('0');
		expect(formatSliderValue(-5)).toBe('-5');
		expect(formatSliderValue(0.5)).toBe('0.5');
	});

	it('appends the suffix right after the number', () => {
		expect(formatSliderValue(120, ' tok/s')).toBe('120 tok/s');
		expect(formatSliderValue(0, 'px')).toBe('0px');
	});

	it('treats an empty suffix like a missing one', () => {
		expect(formatSliderValue(7, '')).toBe('7');
	});

	it('stringifies the number exactly like the old number + string concatenation', () => {
		expect(formatSliderValue(1e21)).toBe('1e+21');
		expect(formatSliderValue(Number.MAX_SAFE_INTEGER)).toBe('9007199254740991');
	});
});

import { computePopoverPosition } from './popover-position';

describe('computePopoverPosition', () => {
	it('keeps the caret at the right edge of the shifted popover', () => {
		const position = computePopoverPosition({
			anchorRect: { top: 100, left: 50 },
			rangeRect: { right: 260, bottom: 120 },
			popoverWidth: 40,
		});

		// left = caret right edge in anchor coordinates (260 - 50).
		expect(position).toStrictEqual({ top: 24, left: 210 });
	});

	it('clamps the popover to one width plus padding when the caret is near the left edge', () => {
		const position = computePopoverPosition({
			anchorRect: { top: 0, left: 0 },
			rangeRect: { right: 12, bottom: 10 },
			popoverWidth: 120,
		});

		// 120 + 8 would overflow the anchor after the -100% shift.
		expect(position.left).toBe(128);
	});

	it('treats a not-yet-measured popover as zero width', () => {
		const position = computePopoverPosition({
			anchorRect: { top: 0, left: 0 },
			rangeRect: { right: 4, bottom: 0 },
			popoverWidth: 0,
		});

		expect(position.left).toBe(8);
	});

	it('applies the vertical padding below the caret line', () => {
		const position = computePopoverPosition({
			anchorRect: { top: 40, left: 0 },
			rangeRect: { right: 0, bottom: 52 },
			popoverWidth: 10,
		});

		expect(position.top).toBe(16);
	});

	it('accepts custom paddings', () => {
		const position = computePopoverPosition({
			anchorRect: { top: 10, left: 10 },
			rangeRect: { right: 30, bottom: 20 },
			popoverWidth: 50,
			paddingX: 2,
			paddingY: 1,
		});

		expect(position).toStrictEqual({ top: 11, left: 52 });
	});
});

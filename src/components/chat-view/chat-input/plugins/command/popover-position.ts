/** Horizontal gap kept between the caret and the popover edge. */
const DEFAULT_PADDING_X = 8

/** Vertical gap kept between the caret line and the popover top edge. */
const DEFAULT_PADDING_Y = 4

export type PopoverPosition = {
	top: number
	left: number
}

export type PopoverPositionInput = {
	/** Viewport rect of the anchor element the popover is positioned inside. */
	anchorRect: { top: number; left: number }
	/** Viewport rect of the caret range the popover is attached to. */
	rangeRect: { right: number; bottom: number }
	/** Current popover width; 0 before the first layout pass. */
	popoverWidth: number
	paddingX?: number
	paddingY?: number
}

/**
 * Coordinates for the "create command" popover.
 *
 * The popover is absolutely positioned inside the anchor element and shifted
 * left by its own width (the translate(-100%, 0) in its class), so `left` is
 * measured from the caret's right edge: the caret stays at the popover's right
 * border. It is clamped to at least one popover width plus the horizontal
 * padding, otherwise the shifted popover would overflow the anchor on the left
 * and be clipped.
 */
export function computePopoverPosition(input: PopoverPositionInput): PopoverPosition {
	const paddingX = input.paddingX ?? DEFAULT_PADDING_X
	const paddingY = input.paddingY ?? DEFAULT_PADDING_Y
	const idealLeft = input.rangeRect.right - input.anchorRect.left
	const minLeft = input.popoverWidth + paddingX
	return {
		top: input.rangeRect.bottom - input.anchorRect.top + paddingY,
		left: Math.max(minLeft, idealLeft),
	}
}

import { Transaction } from "@codemirror/state";

enum UserEvent {
	INPUT = "input",
	INPUT_TYPE = "input.type",
	INPUT_TYPE_COMPOSE = "input.type.compose",
	INPUT_PASTE = "input.paste",
	INPUT_DROP = "input.drop",
	INPUT_COMPLETE = "input.complete",
	DELETE = "delete",
	DELETE_SELECTION = "delete.selection",
	DELETE_FORWARD = "delete.forward",
	DELETE_BACKWARDS = "delete.backward",
	DELETE_CUT = "delete.cut",
	MOVE = "move",
	MOVE_DROP = "move.drop",
	CURSOR_MOVED = "select",
	CURSOR_MOVED_BY_MOUSE = "select.pointer",
	UNDO = "undo",
	REDO = "redo",
}

/**
 * All enum members as runtime values. String enums have no reverse mapping, so
 * Object.values() yields exactly the member values - but only because the
 * helpers below live at module scope: while they were members of a namespace
 * merged into the enum, Object.values() also returned the helper functions
 * themselves (the merged enum object carries them as own enumerable
 * properties). That leaked function source text into values_string().
 */
const USER_EVENT_VALUES: readonly UserEvent[] = Object.values(UserEvent)

/**
 * Enum values ordered from the most to the least specific.
 *
 * CodeMirror's Transaction.isUserEvent(query) matches when the query is the
 * transaction's annotation itself or a dotted prefix of it, so deleting a
 * character ("delete.backward") matches both "delete.backward" and "delete".
 * Walking the candidates from the longest to the shortest makes fromTransaction
 * return the most specific known event (DELETE_BACKWARDS), not the first
 * declared prefix (DELETE). The previous shortest-first walk silently collapsed
 * every family to its root event, which made hasUserTyped() (which looks for
 * INPUT_TYPE) always false.
 */
const USER_EVENT_VALUES_BY_SPECIFICITY: readonly UserEvent[] = [...USER_EVENT_VALUES].sort(
	(a, b) => b.toString().length - a.toString().length,
)

export function isDelete(event: UserEvent): boolean {
	return event.includes("delete")
}

/** True for typing events, including IME composition; paste/drop/complete are not typing. */
export function isTyping(event: UserEvent): boolean {
	return event === UserEvent.INPUT_TYPE || event === UserEvent.INPUT_TYPE_COMPOSE
}

/** True for cursor movement events ("select" and its pointer sub-event). */
export function isCursorMoved(event: UserEvent): boolean {
	return event === UserEvent.CURSOR_MOVED || event === UserEvent.CURSOR_MOVED_BY_MOUSE
}

export function values_string(): Array<string> {
	return USER_EVENT_VALUES.map((event) => event.toString())
}

export function fromString(event: string): UserEvent | null {
	for (const value of USER_EVENT_VALUES) {
		if (event === value.toString()) {
			return value
		}
	}
	return null
}

/**
 * Maps a transaction's CodeMirror user-event annotation to the most specific
 * UserEvent known to the enum.
 *
 * An annotation that is not itself an enum value falls back to the longest
 * known dotted prefix ("input.custom" -> INPUT); annotations from an unknown
 * family, and programmatic transactions with no annotation, yield null.
 */
export function fromTransaction(transaction: Transaction): UserEvent | null {
	for (const candidate of USER_EVENT_VALUES_BY_SPECIFICITY) {
		if (transaction.isUserEvent(candidate.toString())) {
			return candidate
		}
	}
	return null
}

/** True when any event is a typing event. */
export function hasTypingEvent(events: readonly UserEvent[]): boolean {
	return events.some(isTyping)
}

/** True when any event belongs to the delete family. */
export function hasDeleteEvent(events: readonly UserEvent[]): boolean {
	return events.some(isDelete)
}

/** True when any event is a cursor movement. */
export function hasCursorMoveEvent(events: readonly UserEvent[]): boolean {
	return events.some(isCursorMoved)
}

/** True when any event is an undo transaction. */
export function hasUndoEvent(events: readonly UserEvent[]): boolean {
	return events.includes(UserEvent.UNDO)
}

/** True when any event is a redo transaction. */
export function hasRedoEvent(events: readonly UserEvent[]): boolean {
	return events.includes(UserEvent.REDO)
}

export default UserEvent

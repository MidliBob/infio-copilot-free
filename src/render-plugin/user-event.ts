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

export function isDelete(event: UserEvent): boolean {
	return event.includes("delete")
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

export function fromTransaction(transaction: Transaction): UserEvent | null {
	for (const inputType of values_string()) {
		if (transaction.isUserEvent(inputType)) {
			const event = fromString(inputType)
			if (event) {
				return event
			}
		}
	}
	return null
}

export default UserEvent

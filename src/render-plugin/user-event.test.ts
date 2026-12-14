import { EditorState } from "@codemirror/state";

import UserEvent, {
	fromString,
	fromTransaction,
	hasCursorMoveEvent,
	hasDeleteEvent,
	hasRedoEvent,
	hasTypingEvent,
	hasUndoEvent,
	isCursorMoved,
	isDelete,
	isTyping,
	values_string,
} from "./user-event";

describe("values_string", () => {
	it("returns every enum member as a string", () => {
		const values = values_string();

		expect(values).toHaveLength(Object.keys(UserEvent).length);
		expect(values).toContain("input.type");
		expect(values).toContain("select.pointer");
		expect(values).toContain("delete.forward");
		expect(values).toContain("undo");
	});

	it("does not leak the helper functions that used to be namespace members", () => {
		// Object.values() on a namespace-merged enum also returned the helper
		// functions themselves, so values_string() used to carry their source
		// text as junk entries.
		const values = values_string();

		expect(values.every((value) => !value.includes("function"))).toBe(true);
		expect(values.every((value) => !value.includes("=>"))).toBe(true);
		expect(new Set(values).size).toBe(values.length);
	});
});

describe("fromString", () => {
	it("round-trips every value", () => {
		for (const value of values_string()) {
			expect(fromString(value)).not.toBeNull();
		}
		expect(fromString("input.type")).toBe(UserEvent.INPUT_TYPE);
		expect(fromString("delete.cut")).toBe(UserEvent.DELETE_CUT);
	});

	it("returns null for unknown and differently-cased values", () => {
		expect(fromString("")).toBeNull();
		expect(fromString("unknown.event")).toBeNull();
		expect(fromString("INPUT.TYPE")).toBeNull();
	});

	it("matches only whole enum values, not longer event strings", () => {
		expect(fromString("input.")).toBeNull();
		expect(fromString("delete.sel")).toBeNull();
	});
});

describe("isDelete", () => {
	it("matches the delete family and nothing else", () => {
		expect(isDelete(UserEvent.DELETE)).toBe(true);
		expect(isDelete(UserEvent.DELETE_SELECTION)).toBe(true);
		expect(isDelete(UserEvent.DELETE_BACKWARDS)).toBe(true);
		expect(isDelete(UserEvent.DELETE_CUT)).toBe(true);
	});

	it("rejects non-delete events", () => {
		expect(isDelete(UserEvent.INPUT)).toBe(false);
		expect(isDelete(UserEvent.INPUT_TYPE)).toBe(false);
		expect(isDelete(UserEvent.CURSOR_MOVED)).toBe(false);
		expect(isDelete(UserEvent.UNDO)).toBe(false);
	});
});

describe("isTyping", () => {
	it("matches typing and IME composition", () => {
		expect(isTyping(UserEvent.INPUT_TYPE)).toBe(true);
		expect(isTyping(UserEvent.INPUT_TYPE_COMPOSE)).toBe(true);
	});

	it("rejects other input events and non-input events", () => {
		expect(isTyping(UserEvent.INPUT)).toBe(false);
		expect(isTyping(UserEvent.INPUT_PASTE)).toBe(false);
		expect(isTyping(UserEvent.INPUT_DROP)).toBe(false);
		expect(isTyping(UserEvent.INPUT_COMPLETE)).toBe(false);
		expect(isTyping(UserEvent.DELETE_BACKWARDS)).toBe(false);
		expect(isTyping(UserEvent.CURSOR_MOVED)).toBe(false);
		expect(isTyping(UserEvent.UNDO)).toBe(false);
	});
});

describe("isCursorMoved", () => {
	it("matches the select family", () => {
		expect(isCursorMoved(UserEvent.CURSOR_MOVED)).toBe(true);
		expect(isCursorMoved(UserEvent.CURSOR_MOVED_BY_MOUSE)).toBe(true);
	});

	it("rejects other events", () => {
		expect(isCursorMoved(UserEvent.INPUT)).toBe(false);
		expect(isCursorMoved(UserEvent.MOVE)).toBe(false);
		expect(isCursorMoved(UserEvent.MOVE_DROP)).toBe(false);
		expect(isCursorMoved(UserEvent.DELETE_SELECTION)).toBe(false);
		expect(isCursorMoved(UserEvent.UNDO)).toBe(false);
	});
});

describe("fromTransaction", () => {
	const state = EditorState.create({ doc: "abc" });

	function transactionWith(userEvent: string) {
		return state.update({
			changes: { from: 1, insert: "x" },
			userEvent,
		});
	}

	// CodeMirror's Transaction.isUserEvent(query) matches when the query is the
	// annotation itself or a dotted prefix of it. fromTransaction walks the
	// candidates longest-first, so the exact (most specific) known event wins:
	// "input.type" maps to INPUT_TYPE, not to the "input" prefix. The old
	// shortest-first walk returned INPUT for every typing transaction, which is
	// why the previous hasUserTyped() (looking for INPUT_TYPE) never fired.
	it("maps typing transactions to the exact typing event", () => {
		expect(fromTransaction(transactionWith("input.type"))).toBe(UserEvent.INPUT_TYPE);
		expect(fromTransaction(transactionWith("input.type.compose"))).toBe(UserEvent.INPUT_TYPE_COMPOSE);
	});

	it("keeps the other input events distinct instead of collapsing them to input", () => {
		expect(fromTransaction(transactionWith("input"))).toBe(UserEvent.INPUT);
		expect(fromTransaction(transactionWith("input.paste"))).toBe(UserEvent.INPUT_PASTE);
		expect(fromTransaction(transactionWith("input.drop"))).toBe(UserEvent.INPUT_DROP);
		expect(fromTransaction(transactionWith("input.complete"))).toBe(UserEvent.INPUT_COMPLETE);
	});

	it("maps the whole delete family to its specific events", () => {
		expect(fromTransaction(transactionWith("delete"))).toBe(UserEvent.DELETE);
		expect(fromTransaction(transactionWith("delete.selection"))).toBe(UserEvent.DELETE_SELECTION);
		expect(fromTransaction(transactionWith("delete.forward"))).toBe(UserEvent.DELETE_FORWARD);
		expect(fromTransaction(transactionWith("delete.backward"))).toBe(UserEvent.DELETE_BACKWARDS);
		expect(fromTransaction(transactionWith("delete.cut"))).toBe(UserEvent.DELETE_CUT);
	});

	it("maps the select family and the undo/redo events", () => {
		expect(fromTransaction(transactionWith("select"))).toBe(UserEvent.CURSOR_MOVED);
		expect(fromTransaction(transactionWith("select.pointer"))).toBe(UserEvent.CURSOR_MOVED_BY_MOUSE);
		expect(fromTransaction(transactionWith("undo"))).toBe(UserEvent.UNDO);
		expect(fromTransaction(transactionWith("redo"))).toBe(UserEvent.REDO);
	});

	it("falls back to the longest known prefix for unknown sub-events", () => {
		expect(fromTransaction(transactionWith("input.custom"))).toBe(UserEvent.INPUT);
		expect(fromTransaction(transactionWith("delete.line"))).toBe(UserEvent.DELETE);
		expect(fromTransaction(transactionWith("select.range"))).toBe(UserEvent.CURSOR_MOVED);
	});

	it("returns null for an unknown annotation family", () => {
		expect(fromTransaction(transactionWith("custom.event"))).toBeNull();
	});

	it("returns null for a programmatic transaction without a user event", () => {
		const transaction = state.update({ changes: { from: 1, insert: "x" } });

		expect(fromTransaction(transaction)).toBeNull();
	});
});

// These helpers are what DocumentChanges predicates delegate to; they also
// replace the Obsidian-only Array.prototype.contains patch the predicates used
// to rely on, so the behaviour is testable in plain node.
describe("event-list predicates", () => {
	it("hasTypingEvent only accepts typing and composition events", () => {
		expect(hasTypingEvent([UserEvent.INPUT_TYPE])).toBe(true);
		expect(hasTypingEvent([UserEvent.INPUT, UserEvent.INPUT_TYPE_COMPOSE])).toBe(true);
		expect(hasTypingEvent([UserEvent.INPUT_PASTE, UserEvent.INPUT_COMPLETE])).toBe(false);
		expect(hasTypingEvent([UserEvent.DELETE_BACKWARDS])).toBe(false);
		expect(hasTypingEvent([])).toBe(false);
	});

	it("hasDeleteEvent accepts the whole delete family", () => {
		expect(hasDeleteEvent([UserEvent.DELETE])).toBe(true);
		expect(hasDeleteEvent([UserEvent.INPUT, UserEvent.DELETE_BACKWARDS])).toBe(true);
		expect(hasDeleteEvent([UserEvent.DELETE_SELECTION])).toBe(true);
		expect(hasDeleteEvent([UserEvent.MOVE_DROP, UserEvent.UNDO])).toBe(false);
		expect(hasDeleteEvent([])).toBe(false);
	});

	it("hasCursorMoveEvent accepts both select events", () => {
		expect(hasCursorMoveEvent([UserEvent.CURSOR_MOVED])).toBe(true);
		expect(hasCursorMoveEvent([UserEvent.INPUT, UserEvent.CURSOR_MOVED_BY_MOUSE])).toBe(true);
		expect(hasCursorMoveEvent([UserEvent.MOVE, UserEvent.MOVE_DROP])).toBe(false);
		expect(hasCursorMoveEvent([])).toBe(false);
	});

	it("hasUndoEvent and hasRedoEvent are exact", () => {
		expect(hasUndoEvent([UserEvent.UNDO])).toBe(true);
		expect(hasUndoEvent([UserEvent.REDO])).toBe(false);
		expect(hasUndoEvent([])).toBe(false);
		expect(hasRedoEvent([UserEvent.REDO])).toBe(true);
		expect(hasRedoEvent([UserEvent.UNDO])).toBe(false);
		expect(hasRedoEvent([])).toBe(false);
	});
});

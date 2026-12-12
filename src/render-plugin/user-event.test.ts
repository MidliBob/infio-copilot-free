import { EditorState } from "@codemirror/state";

import UserEvent, { fromString, fromTransaction, isDelete, values_string } from "./user-event";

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

describe("fromTransaction", () => {
	const state = EditorState.create({ doc: "abc" });

	// CodeMirror's Transaction.isUserEvent(query) matches when the query is a
	// dotted prefix of the transaction's annotation, and the helpers return the
	// FIRST enum value that matches. INPUT is declared before INPUT_TYPE, so a
	// typing transaction maps to INPUT - this is unchanged from before the
	// suppression directive was removed and is pinned here on purpose.
	it("maps a typing transaction to the shortest matching prefix", () => {
		const transaction = state.update({
			changes: { from: 1, insert: "x" },
			userEvent: "input.type",
		});

		expect(fromTransaction(transaction)).toBe(UserEvent.INPUT);
	});

	it("maps a deletion transaction to the shortest matching prefix", () => {
		const transaction = state.update({
			changes: { from: 1, to: 2 },
			userEvent: "delete.backward",
		});

		expect(fromTransaction(transaction)).toBe(UserEvent.DELETE);
	});

	it("returns null for a programmatic transaction without a user event", () => {
		const transaction = state.update({ changes: { from: 1, insert: "x" } });

		expect(fromTransaction(transaction)).toBeNull();
	});
});

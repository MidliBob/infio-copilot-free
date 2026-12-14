import { err, ok } from "neverthrow";

import { checkAgainstGuardRails, extractAnswerFromChainOfThoughts } from "./answer-extraction";

const DEFAULT_REGEX = "(.|\\n)*ANSWER:";

function answerOf(input: string, regex = DEFAULT_REGEX): string | null {
	const result = extractAnswerFromChainOfThoughts(ok(input), regex);
	return result.isOk() ? result.value : null;
}

function errorOf(input: string, regex = DEFAULT_REGEX): string | null {
	const result = extractAnswerFromChainOfThoughts(ok(input), regex);
	return result.isErr() ? result.error.message : null;
}

describe("extractAnswerFromChainOfThoughts", () => {
	it("passes an upstream error through untouched", () => {
		const failure = new Error("network down");
		const result = extractAnswerFromChainOfThoughts(err(failure), DEFAULT_REGEX);

		expect(result.isErr()).toBe(true);
		expect(result.isErr() ? result.error : null).toBe(failure);
	});

	it("strips the THOUGHT/LANGUAGE/ANSWER scaffold and keeps the answer", () => {
		const response =
			"THOUGHT: The user talks about sensor tests.\n" +
			"LANGUAGE: Russian\n" +
			"ANSWER: Проанализировать результаты работы и скорректировать параметры.";

		expect(answerOf(response)).toBe(" Проанализировать результаты работы и скорректировать параметры.");
	});

	it("keeps a multi-line answer intact after the ANSWER: marker", () => {
		const response = "THOUGHT: completing the function\nLANGUAGE: TypeScript\nANSWER: let timer;\nreturn timer;";

		expect(answerOf(response)).toBe(" let timer;\nreturn timer;");
	});

	it("uses the last ANSWER: marker (greedy regex, unchanged behaviour)", () => {
		const response = "THOUGHT: x\nANSWER: first\nANSWER: second";

		expect(answerOf(response)).toBe(" second");
	});

	it("returns a plain response without any scaffold as-is", () => {
		// Observed in the wild: a local model answered a completion request
		// directly, without THOUGHT/LANGUAGE/ANSWER. This used to fail with
		// "No match found" and the suggestion was dropped.
		const response =
			"Тесты шместы квадротесты, которые мы провели, подтвердили необходимость более точного контроля над параметрами сенсоров.";

		expect(answerOf(response)).toBe(response);
	});

	it("does not trim a plain response, so code indentation survives", () => {
		const response = "  const x = 1;\n  return x";

		expect(answerOf(response)).toBe(response);
	});

	it("keeps a plain response that merely mentions THOUGHT: inside a line", () => {
		const response = "The THOUGHT: is not a line label here.";

		expect(answerOf(response)).toBe(response);
	});

	it("returns an empty response for the guard rails to reject", () => {
		expect(answerOf("")).toBe("");
	});

	it("rejects a structured response that has THOUGHT/LANGUAGE but no ANSWER:", () => {
		const message = errorOf("THOUGHT: The user talks about sensor tests.\nLANGUAGE: Russian");

		expect(message).not.toBeNull();
		expect(message).toContain("no ANSWER: marker");
	});

	it("rejects a response with only a LANGUAGE: label and trailing prose", () => {
		const message = errorOf("LANGUAGE: Russian\nпривет");

		expect(message).not.toBeNull();
		expect(message).toContain("no ANSWER: marker");
	});

	it("treats lowercase scaffold labels as structured too", () => {
		const message = errorOf("thought: x\nlanguage: Russian");

		expect(message).not.toBeNull();
		expect(message).toContain("no ANSWER: marker");
	});

	it("honours a custom removal regex", () => {
		const response = "THINK: planning\nFINAL: hello";

		expect(answerOf(response, "(.|\\n)*FINAL:")).toBe(" hello");
	});

	it("turns an uncompilable regex into an error instead of throwing", () => {
		const message = errorOf("ANSWER: x", "(unclosed");

		expect(message).not.toBeNull();
		expect(message).toContain("Invalid regular expression");
	});
});

describe("checkAgainstGuardRails", () => {
	it("passes an upstream error through untouched", () => {
		const failure = new Error("no match");
		const result = checkAgainstGuardRails(err(failure));

		expect(result.isErr()).toBe(true);
		expect(result.isErr() ? result.error : null).toBe(failure);
	});

	it("rejects an empty answer", () => {
		const result = checkAgainstGuardRails(ok(""));

		expect(result.isErr()).toBe(true);
		expect(result.isErr() ? result.error.message : null).toBe("Empty result");
	});

	it("rejects an answer that echoed the <mask/> placeholder", () => {
		const result = checkAgainstGuardRails(ok("before <mask/> after"));

		expect(result.isErr()).toBe(true);
		expect(result.isErr() ? result.error.message : null).toBe("Mask in result");
	});

	it("accepts a normal answer", () => {
		const result = checkAgainstGuardRails(ok("hello"));

		expect(result.isOk()).toBe(true);
		expect(result.isOk() ? result.value : null).toBe("hello");
	});

	it("leaves whitespace-only answers to the suggesting-state trim check", () => {
		const result = checkAgainstGuardRails(ok("   "));

		expect(result.isOk()).toBe(true);
		expect(result.isOk() ? result.value : null).toBe("   ");
	});
});

import { Result, err, ok } from "neverthrow";

/**
 * Labels of the chain-of-thought scaffold requested by the default autocomplete
 * prompt ("THOUGHT: ... / LANGUAGE: ... / ANSWER: ..."). They are only used to
 * tell a malformed structured response apart from a plain answer: small local
 * models frequently ignore the requested format and answer directly, and that
 * answer must not be thrown away as "No match found".
 */
const CHAIN_OF_THOUGHT_LABEL = /(?:^|\n)\s*(?:THOUGHT|LANGUAGE)\s*:/i;

/**
 * Removes the chain-of-thought prefix from the model response and returns the
 * answer part.
 *
 * - structured response: the configured regex (default `(.|\n)*ANSWER:`) strips
 *   everything up to and including the last ANSWER: marker;
 * - response that looks structured (has a THOUGHT:/LANGUAGE: label) but has no
 *   ANSWER: marker: an error with an actionable message — the response is not
 *   a trustworthy answer;
 * - plain response (the model ignored the scaffold): returned as-is, untrimmed,
 *   so indentation and the surrounding text survive post-processing.
 */
export function extractAnswerFromChainOfThoughts(
	result: Result<string, Error>,
	removePreAnswerGenerationRegex: string,
): Result<string, Error> {
	if (result.isErr()) {
		return result;
	}

	let regex: RegExp;
	try {
		regex = new RegExp(removePreAnswerGenerationRegex, "gm");
	} catch (error) {
		// The settings schema already rejects uncompilable regexes; this guard
		// keeps a bad value from escaping the neverthrow contract as a throw.
		return err(error instanceof Error ? error : new Error("Invalid chain-of-thought removal regex"));
	}

	const response = result.value;
	const withoutThoughts = response.replace(regex, "");
	if (withoutThoughts !== response) {
		return ok(withoutThoughts);
	}

	if (CHAIN_OF_THOUGHT_LABEL.test(response)) {
		return err(
			new Error(
				"Model response has no ANSWER: marker - it did not follow the THOUGHT/LANGUAGE/ANSWER format",
			),
		);
	}

	return ok(response);
}

/**
 * Rejects answers that must never be shown as an inline suggestion: an empty
 * answer and an answer that still contains the <mask/> placeholder (the model
 * echoed the prompt instead of filling it in).
 */
export function checkAgainstGuardRails(
	result: Result<string, Error>,
): Result<string, Error> {
	if (result.isErr()) {
		return result;
	}
	if (result.value.length === 0) {
		return err(new Error("Empty result"));
	}
	if (result.value.includes("<mask/>")) {
		return err(new Error("Mask in result"));
	}
	return result;
}

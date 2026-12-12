import type { DiffResult } from "../types"

import { SearchReplaceDiffStrategy } from "./search-replace"

function contentOf(result: DiffResult): string {
	if (!result.success) {
		throw new Error(`expected success, got: ${result.error ?? "no error message"}`)
	}
	return result.content
}

describe("SearchReplaceDiffStrategy.applyDiff", () => {
	const strategy = new SearchReplaceDiffStrategy()

	it("replaces an exactly matching block", async () => {
		const result = await strategy.applyDiff(
			"alpha\nbeta\ngamma",
			"<<<<<<< SEARCH\nbeta\n=======\nBETA\n>>>>>>> REPLACE",
		)

		expect(contentOf(result)).toBe("alpha\nBETA\ngamma")
	})

	it("preserves the indentation of the matched line", async () => {
		const result = await strategy.applyDiff(
			"if (ready) {\n\treturn 1\n}",
			"<<<<<<< SEARCH\nreturn 1\n=======\nreturn 2\n>>>>>>> REPLACE",
		)

		expect(contentOf(result)).toBe("if (ready) {\n\treturn 2\n}")
	})

	it("applies the replace block's relative indentation on top of the matched one", async () => {
		const result = await strategy.applyDiff(
			"if (ready) {\n\treturn 1\n}",
			"<<<<<<< SEARCH\nreturn 1\n=======\nif (x) {\n\treturn 2\n}\n>>>>>>> REPLACE",
		)

		expect(contentOf(result)).toBe("if (ready) {\n\tif (x) {\n\t\treturn 2\n\t}\n}")
	})

	it("strips echoed line numbers from both blocks", async () => {
		const result = await strategy.applyDiff(
			"alpha\nbeta",
			"<<<<<<< SEARCH\n1 | alpha\n2 | beta\n=======\n1 | alpha\n2 | GAMMA\n>>>>>>> REPLACE",
		)

		expect(contentOf(result)).toBe("alpha\nGAMMA")
	})

	it("keeps CRLF line endings", async () => {
		const result = await strategy.applyDiff(
			"alpha\r\nbeta\r\ngamma",
			"<<<<<<< SEARCH\nbeta\n=======\nBETA\n>>>>>>> REPLACE",
		)

		expect(contentOf(result)).toBe("alpha\r\nBETA\r\ngamma")
	})

	it("rejects content without the search/replace markers", async () => {
		const result = await strategy.applyDiff("alpha", "no markers here")

		expect(result.success).toBe(false)
		if (!result.success) {
			expect(result.error).toContain("Invalid diff format")
		}
	})

	it("reports a block that does not match the original", async () => {
		const result = await strategy.applyDiff(
			"alpha\nbeta",
			"<<<<<<< SEARCH\nzzz\n=======\nyyy\n>>>>>>> REPLACE",
		)

		expect(result.success).toBe(false)
		if (!result.success) {
			expect(result.error).toContain("No sufficiently similar match found")
		}
	})
})

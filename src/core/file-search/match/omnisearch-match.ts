import { App } from "obsidian";
import {
	MAX_RESULTS,
	SearchResult,
	findLineDetails,
	formatResults,
	truncateLine,
} from '../search-common';
import { logger } from '../../../utils/logger'

type SearchMatchApi = {
	match: string;
	offset: number;
};

type ResultNoteApi = {
	score: number;
	vault: string;
	path: string;
	basename: string;
	foundWords: string[];
	matches: SearchMatchApi[];
	excerpt: string;
};

type OmnisearchApi = {
	search: (query: string) => Promise<ResultNoteApi[]>;
	// ... other API methods
};

declare global {
	interface Window {
		// Absent unless the Omnisearch community plugin is installed.
		omnisearch?: OmnisearchApi;
	}
}

/**
 * Returns the Omnisearch plugin API when it is installed and exposes `search`,
 * undefined otherwise (the global is only declared as optional).
 */
function getOmnisearchApi(): OmnisearchApi | undefined {
	const api = window.omnisearch;
	return api !== undefined && typeof api.search === "function" ? api : undefined;
}

/**
 * Searches using Omnisearch and builds context for each match.
 * @param query The search query for Omnisearch. Note: Omnisearch does not support full regex.
 * @param app The Obsidian App instance.
 * @returns A formatted string of search results.
 */
export async function matchSearchUsingOmnisearch(
	query: string,
	app: App,
): Promise<string> {
	try {
		const omnisearch = getOmnisearchApi();
		if (omnisearch === undefined) {
			throw new Error(
				"Omnisearch plugin not found or not active. Please install and enable it to use this search feature."
			);
		}

		// Omnisearch is not a regex engine.
		// The `query` will be treated as a keyword/fuzzy search by the plugin.
		const apiResults = await omnisearch.search(query);
		if (apiResults.length === 0) {
			logger.error("No results found.");
			return "No results found."
		}

		const results: SearchResult[] = [];

		for (const result of apiResults) {
			if (results.length >= MAX_RESULTS) {
				break; // Stop processing new files if we have enough results
			}
			if (result.matches.length === 0) continue;

			const fileContent = await app.vault.adapter.read(result.path);
			const lines = fileContent.split("\n");

			for (const match of result.matches) {
				if (results.length >= MAX_RESULTS) {
					break; // Stop processing matches if we have enough results
				}

				const { lineNumber, columnNumber, lineContent } = findLineDetails(
					lines,
					match.offset
				);

				if (lineNumber === -1) continue;

				const searchResult: SearchResult = {
					file: result.path,
					line: lineNumber + 1, // ripgrep is 1-based, so we adjust
					column: columnNumber + 1,
					match: truncateLine(lineContent.trimEnd()),
					beforeContext: lineNumber > 0 ? [truncateLine(lines[lineNumber - 1].trimEnd())] : [],
					afterContext:
						lineNumber < lines.length - 1
							? [truncateLine(lines[lineNumber + 1].trimEnd())]
							: [],
				};
				results.push(searchResult);
			}
		}

		return formatResults(results, ".\\");
	} catch (error) {
		logger.error("Error during Omnisearch processing:", error);
		return "An error occurred during the search.";
	}
}
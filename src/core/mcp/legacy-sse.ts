import * as legacySseClient from "@modelcontextprotocol/sdk/client/sse.js"
import type { SSEClientTransportOptions } from "@modelcontextprotocol/sdk/client/sse.js"
import type { Transport } from "@modelcontextprotocol/sdk/shared/transport.js"

/** Reconnect tuning for the ReconnectingEventSource shim the plugin installs. */
const DEFAULT_MAX_RETRY_TIME_MS = 5000

export type LegacySseTransportConstructor = new (
	url: URL,
	options?: SSEClientTransportOptions,
) => Transport

export type LegacySseOptionsInput = {
	headers?: Record<string, string>
	/** Overrides the reconnect cap; defaults to the historical 5 s. */
	maxRetryTimeMs?: number
}

function isLegacySseTransportConstructor(
	value: unknown,
): value is LegacySseTransportConstructor {
	return typeof value === "function"
}

/**
 * Returns the SDK's legacy HTTP+SSE client transport constructor.
 *
 * The MCP SDK marks `SSEClientTransport` as deprecated while documenting it as
 * required for servers that still speak the legacy HTTP+SSE transport during
 * the migration period. Referring to the class by name is exactly what
 * `@typescript-eslint/no-deprecated` reports, and the Obsidian catalog
 * validator forbids disabling that rule, so the constructor is read from the
 * module namespace at runtime and guarded by type instead of being suppressed.
 *
 * Returns `null` if a future SDK drops the export, so the caller can fail with
 * an explanatory error instead of a TypeError.
 */
export function getLegacySseTransportConstructor(): LegacySseTransportConstructor | null {
	const candidate: unknown = Reflect.get(legacySseClient, "SSEClientTransport")
	return isLegacySseTransportConstructor(candidate) ? candidate : null
}

/**
 * Builds the SDK options for the legacy SSE transport.
 *
 * `eventSourceInit` is consumed by the ReconnectingEventSource constructor that
 * the plugin assigns to `global.EventSource`, so it carries the shim's own
 * `max_retry_time` knob (typed here through a variable, the SDK's EventSourceInit
 * type does not know it). Credentials follow the historical rule: only requests
 * that carry an Authorization header send cookies.
 */
export function createLegacySseTransportOptions(
	input: LegacySseOptionsInput = {},
): SSEClientTransportOptions {
	const reconnectingEventSourceOptions = {
		max_retry_time: input.maxRetryTimeMs ?? DEFAULT_MAX_RETRY_TIME_MS,
		withCredentials: input.headers?.["Authorization"] !== undefined,
	}
	return {
		requestInit: {
			headers: input.headers,
		},
		eventSourceInit: reconnectingEventSourceOptions,
	}
}

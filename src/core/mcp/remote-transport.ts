import type { Client } from "@modelcontextprotocol/sdk/client/index.js"
import type { Transport } from "@modelcontextprotocol/sdk/shared/transport.js"

/** URL-based MCP transport, as declared in the server config. */
export type RemoteTransportKind = "sse" | "streamableHttp"

export type RemoteTransportAttempt = {
	kind: RemoteTransportKind
	/**
	 * Builds the transport lazily: the legacy SSE transport patches the global
	 * EventSource on creation, so it must not be built unless it is used.
	 */
	create: () => Transport
}

/**
 * Ordered connection plan for a URL-based MCP server.
 *
 * `streamableHttp` configs start with the current Streamable HTTP transport and
 * retry over legacy HTTP+SSE when the handshake is rejected: the MCP SDK marks
 * SSE as deprecated but documents it as required while servers predate the
 * 2025-03-26 transport spec. Explicit `sse` configs go straight to SSE.
 */
export function planRemoteTransports(
	kind: RemoteTransportKind,
	createStreamableHttp: () => Transport,
	createSse: () => Transport,
): RemoteTransportAttempt[] {
	if (kind === "streamableHttp") {
		return [
			{ kind: "streamableHttp", create: createStreamableHttp },
			{ kind: "sse", create: createSse },
		]
	}
	return [{ kind: "sse", create: createSse }]
}

export type RemoteTransportConnection = {
	transport: Transport
	kind: RemoteTransportKind
}

function describeFailure(error: unknown): string {
	return error instanceof Error ? error.message : String(error)
}

/**
 * Connects the client over the first transport whose handshake succeeds,
 * closing every transport that failed before trying the next one and reporting
 * each fallback through `onFallback`.
 *
 * When every attempt fails the thrown error names every transport that was
 * tried and keeps their messages, so the connection error shown to the user
 * still carries the original cause (for example the 4xx Streamable HTTP
 * initialize response plus the SSE failure).
 */
export async function connectRemoteTransport(
	client: Pick<Client, "connect">,
	attempts: readonly RemoteTransportAttempt[],
	onFallback: (next: RemoteTransportAttempt, error: unknown) => void,
): Promise<RemoteTransportConnection> {
	const failures: string[] = []
	for (let index = 0; index < attempts.length; index += 1) {
		const attempt = attempts[index]
		const transport = attempt.create()
		try {
			await client.connect(transport)
			return { transport, kind: attempt.kind }
		} catch (error) {
			failures.push(`${attempt.kind}: ${describeFailure(error)}`)
			try {
				await transport.close()
			} catch {
				// Closing a transport that never finished starting is best effort.
			}
			const next = attempts[index + 1]
			if (index + 1 >= attempts.length) {
				break
			}
			onFallback(next, error)
		}
	}
	const tried = attempts.map((attempt) => attempt.kind).join(" -> ")
	throw new Error(`Could not connect over ${tried}: ${failures.join("; ")}`)
}

import type { Transport } from "@modelcontextprotocol/sdk/shared/transport.js"

import { connectRemoteTransport, planRemoteTransports } from "./remote-transport"

type RecordedTransport = {
	transport: Transport
	closeCalls: number
}

function makeTransport(label: string, events: string[]): RecordedTransport {
	const record: RecordedTransport = {
		transport: {
			start: async () => {
				events.push(`start:${label}`)
			},
			send: async () => undefined,
			close: async () => {
				record.closeCalls += 1
				events.push(`close:${label}`)
			},
		},
		closeCalls: 0,
	}
	return record
}

describe("planRemoteTransports", () => {
	it("prefers Streamable HTTP and keeps SSE as the fallback", () => {
		const events: string[] = []
		const primary = makeTransport("streamable", events)
		const fallback = makeTransport("sse", events)

		const plan = planRemoteTransports(
			"streamableHttp",
			() => primary.transport,
			() => fallback.transport,
		)

		expect(plan.map((attempt) => attempt.kind)).toStrictEqual(["streamableHttp", "sse"])
	});

	it("builds transports lazily so the SSE global patch is not applied needlessly", () => {
		const events: string[] = []
		const primary = makeTransport("streamable", events)
		const fallback = makeTransport("sse", events)
		let fallbackBuilds = 0

		const plan = planRemoteTransports(
			"streamableHttp",
			() => primary.transport,
			() => {
				fallbackBuilds += 1
				return fallback.transport
			},
		)

		expect(plan).toHaveLength(2);
		expect(fallbackBuilds).toBe(0);
	});

	it("uses SSE only for explicit sse configs", () => {
		const events: string[] = []
		const primary = makeTransport("streamable", events)
		const fallback = makeTransport("sse", events)

		const plan = planRemoteTransports(
			"sse",
			() => primary.transport,
			() => fallback.transport,
		)

		expect(plan.map((attempt) => attempt.kind)).toStrictEqual(["sse"])
	});
})

describe("connectRemoteTransport", () => {
	it("connects over the first transport without touching the fallback", async () => {
		const events: string[] = []
		const primary = makeTransport("streamable", events)
		const fallback = makeTransport("sse", events)
		const connected: string[] = []
		const fallbacks: string[] = []

		const result = await connectRemoteTransport(
			{
				connect: async (transport: Transport): Promise<void> => {
					connected.push(transport === primary.transport ? "streamable" : "sse")
				},
			},
			planRemoteTransports("streamableHttp", () => primary.transport, () => fallback.transport),
			(next) => {
				fallbacks.push(next.kind)
			},
		)

		expect(result.kind).toBe("streamableHttp");
		expect(connected).toStrictEqual(["streamable"]);
		expect(fallbacks).toStrictEqual([]);
		expect(primary.closeCalls).toBe(0);
	});

	it("closes the failed transport and falls back to SSE", async () => {
		const events: string[] = []
		const primary = makeTransport("streamable", events)
		const fallback = makeTransport("sse", events)
		const fallbacks: string[] = []

		const result = await connectRemoteTransport(
			{
				connect: async (transport: Transport): Promise<void> => {
					if (transport === primary.transport) {
						throw new Error("4xx from initialize")
					}
				},
			},
			planRemoteTransports("streamableHttp", () => primary.transport, () => fallback.transport),
			(next, error) => {
				fallbacks.push(`${next.kind}: ${error instanceof Error ? error.message : "?"}`)
			},
		)

		expect(result.kind).toBe("sse");
		expect(result.transport).toBe(fallback.transport);
		expect(primary.closeCalls).toBe(1);
		expect(fallback.closeCalls).toBe(0);
		expect(fallbacks).toStrictEqual(["sse: 4xx from initialize"]);
	});

	it("reports every attempted transport when all of them fail", async () => {
		const events: string[] = []
		const primary = makeTransport("streamable", events)
		const fallback = makeTransport("sse", events)

		await expect(
			connectRemoteTransport(
				{
					connect: async (transport: Transport): Promise<void> => {
						throw new Error(transport === primary.transport ? "4xx" : "no event stream")
					},
				},
				planRemoteTransports("streamableHttp", () => primary.transport, () => fallback.transport),
				() => undefined,
			),
		).rejects.toThrow("Could not connect over streamableHttp -> sse: streamableHttp: 4xx; sse: no event stream");
		expect(primary.closeCalls).toBe(1);
		expect(fallback.closeCalls).toBe(1);
	});

	it("does not mask the only failure of an explicit sse config", async () => {
		const events: string[] = []
		const fallback = makeTransport("sse", events)

		await expect(
			connectRemoteTransport(
				{ connect: async (): Promise<void> => { throw new Error("403"); } },
				planRemoteTransports("sse", () => fallback.transport, () => fallback.transport),
				() => undefined,
			),
		).rejects.toThrow("Could not connect over sse: sse: 403");
	});

	it("keeps the fallback error when closing the failed transport throws", async () => {
		const events: string[] = []
		const primary = makeTransport("streamable", events)
		const fallback = makeTransport("sse", events)
		primary.transport.close = async () => {
			primary.closeCalls += 1
			throw new Error("close failed")
		}

		const result = await connectRemoteTransport(
			{
				connect: async (transport: Transport): Promise<void> => {
					if (transport === primary.transport) {
						throw new Error("4xx")
					}
				},
			},
			planRemoteTransports("streamableHttp", () => primary.transport, () => fallback.transport),
			() => undefined,
		)

		expect(result.kind).toBe("sse");
		expect(primary.closeCalls).toBe(1);
	});
})

/**
 * Returns the member of `allowed` that equals `value`, or `fallback` when the
 * value is outside the enum. Host callbacks (Obsidian dropdowns, persisted
 * JSON) hand us plain strings; this narrows them without a type assertion and
 * keeps the same fail-closed fallback the settings schemas use via `.catch()`.
 */
export function narrowEnumValue<T extends string>(
	value: string,
	allowed: readonly T[],
	fallback: T,
): T {
	for (const candidate of allowed) {
		if (candidate === value) {
			return candidate
		}
	}
	return fallback
}

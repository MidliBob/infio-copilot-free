/**
 * Minimal lodash-compatible helpers.
 *
 * The plugin only used a handful of lodash utilities; keeping the whole
 * package (plus lodash.debounce / lodash.isequal) needlessly grew the bundle
 * and pulled deprecated dependencies into package.json. These implementations
 * cover exactly the semantics the codebase relies on, including lodash's
 * `isObject` treating arrays as objects and string paths like `a.b[0].c`.
 */

export function cloneDeep<T>(value: T): T {
	return structuredClone(value)
}

function toPath(path: string): string[] {
	return path
		.replace(/\[(\d+)\]/g, '.$1')
		.split('.')
		.filter((part) => part.length > 0)
}

type Obj = Record<string, unknown>

/** Narrows to an indexable object; arrays count as objects, like in lodash. */
export function isObject(value: unknown): value is Obj {
	return value !== null && typeof value === 'object'
}

/** Reads one field of a possibly-missing object as `unknown`. */
function readField(value: unknown, key: string): unknown {
	return isObject(value) ? value[key] : undefined
}

export function has(object: unknown, path: string): boolean {
	let current: unknown = object
	for (const key of toPath(path)) {
		if (!isObject(current) || !(key in current)) {
			return false
		}
		current = current[key]
	}
	return true
}

export function get(object: unknown, path: string): unknown {
	let current: unknown = object
	for (const key of toPath(path)) {
		if (!isObject(current)) {
			return undefined
		}
		current = current[key]
	}
	return current
}

export function set(object: unknown, path: string, value: unknown): void {
	const keys = toPath(path)
	if (keys.length === 0 || !isObject(object)) {
		return
	}
	let current: Obj = object
	for (const key of keys.slice(0, -1)) {
		const next = current[key]
		if (isObject(next)) {
			current = next
		} else {
			const container: Obj = {}
			current[key] = container
			// Follow an accessor that replaced the value, like the old read-back.
			const stored = current[key]
			current = isObject(stored) ? stored : container
		}
	}
	const last = keys.at(-1)
	if (last !== undefined) {
		current[last] = value
	}
}

export function unset(object: unknown, path: string): void {
	const keys = toPath(path)
	if (keys.length === 0) {
		return
	}
	let current: unknown = object
	for (const key of keys.slice(0, -1)) {
		if (!isObject(current)) {
			return
		}
		current = current[key]
	}
	const last = keys.at(-1)
	if (isObject(current) && last !== undefined) {
		Reflect.deleteProperty(current, last)
	}
}

type Iteratee<T> = { bivariantHack(value: T, key: string | number): void }['bivariantHack']

export function each<T>(collection: T[] | Record<string, T>, iteratee: Iteratee<T>): void {
	if (Array.isArray(collection)) {
		collection.forEach((value, index) => { iteratee(value, index); })
		return
	}
	for (const [key, value] of Object.entries(collection)) {
		iteratee(value, key)
	}
}

export function isArray(value: unknown): value is unknown[] {
	return Array.isArray(value)
}

export function isNumber(value: unknown): value is number {
	return typeof value === 'number'
}

export function isString(value: unknown): value is string {
	return typeof value === 'string'
}

export function isEqual(a: unknown, b: unknown): boolean {
	if (a === b) {
		return true
	}
	if (typeof a !== typeof b || a === null || b === null || typeof a !== 'object') {
		// NaN equality, mirroring lodash
		return typeof a === 'number' && typeof b === 'number' && Number.isNaN(a) && Number.isNaN(b)
	}
	const aIsArray = Array.isArray(a)
	const bIsArray = Array.isArray(b)
	if (aIsArray !== bIsArray) {
		return false
	}
	if (aIsArray && bIsArray) {
		const left = a
		const right = b
		return left.length === right.length && left.every((item, i) => isEqual(item, right[i]))
	}
	if (!isObject(a) || !isObject(b)) {
		return false
	}
	const leftKeys = Object.keys(a)
	const rightKeys = Object.keys(b)
	if (leftKeys.length !== rightKeys.length) {
		return false
	}
	return leftKeys.every(
		(key) =>
			Object.prototype.hasOwnProperty.call(b, key) &&
			isEqual(readField(a, key), readField(b, key)),
	)
}

export interface DebounceOptions {
	maxWait?: number
}

export type Debounced<A extends unknown[], R> = ((
	...args: A
) => Promise<Awaited<R> | undefined>) & { cancel: () => void }

/**
 * Trailing-edge debounce with optional maxWait. The returned callable resolves
 * with the last invocation's result, or `undefined` when cancelled or when the
 * callback throws; `cancel` drops the pending call without invoking it.
 */
export function debounce<A extends unknown[], R>(
	func: (...args: A) => R,
	timeout = 300,
	options: DebounceOptions = {},
): Debounced<A, R> {
	let timer: number | undefined
	let maxTimer: number | undefined
	let pending:
		| {
				args: A
				resolve: (value: Awaited<R> | undefined) => void
				reject: (reason: unknown) => void
		  }
		| undefined

	const invoke = (): void => {
		if (timer !== undefined) window.clearTimeout(timer)
		if (maxTimer !== undefined) window.clearTimeout(maxTimer)
		timer = undefined
		maxTimer = undefined
		const current = pending
		pending = undefined
		if (!current) return
		let result: R | undefined
		try {
			result = func(...current.args)
		} catch {
			current.resolve(undefined)
			return
		}
		// Adopt the callback's promise (if any) so async callbacks resolve the
		// same promise the caller awaits, while rejections still propagate.
		Promise.resolve(result).then(current.resolve, current.reject)
	}

	const debounced = (...args: A): Promise<Awaited<R> | undefined> => {
		return new Promise<Awaited<R> | undefined>((resolve, reject) => {
			pending = { args, resolve, reject }
			if (timer !== undefined) window.clearTimeout(timer)
			timer = window.setTimeout(invoke, timeout)
			if (options.maxWait !== undefined && maxTimer === undefined) {
				maxTimer = window.setTimeout(invoke, options.maxWait)
			}
		})
	}

	const cancel = (): void => {
		if (timer !== undefined) window.clearTimeout(timer)
		if (maxTimer !== undefined) window.clearTimeout(maxTimer)
		timer = undefined
		maxTimer = undefined
		const current = pending
		pending = undefined
		if (current) current.resolve(undefined)
	}

	return Object.assign(debounced, { cancel })
}

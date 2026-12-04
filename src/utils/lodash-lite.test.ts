/** @jest-environment jsdom */
import { debounce, each, get, has, isArray, isEqual, isNumber, isObject, isString, set, unset } from './lodash-lite'

describe('lodash-lite path helpers', () => {
	it('reads and checks nested paths with bracket indexes', () => {
		const value = { a: { b: [{ c: 42 }] } }
		expect(get(value, 'a.b[0].c')).toBe(42)
		expect(has(value, 'a.b[0].c')).toBe(true)
		expect(has(value, 'a.b[1].c')).toBe(false)
		expect(get(value, 'a.b[1].c')).toBeUndefined()
	})

	it('stops at non-object intermediates', () => {
		expect(get({ a: [1, 2] }, 'a.length')).toBe(2)
		expect(get({ a: 'text' }, 'a.length')).toBeUndefined()
		expect(get({ a: null }, 'a.b')).toBeUndefined()
		expect(has({ a: null }, 'a.b')).toBe(false)
	})

	it('keeps the empty path pointing at the source object', () => {
		const value = { a: 1 }
		expect(get(value, '')).toBe(value)
		expect(has(value, '')).toBe(true)
	})

	it('creates missing containers when setting a deep path', () => {
		const target: Record<string, unknown> = {}
		set(target, 'a.b[1].c', 7)
		expect(target).toEqual({ a: { b: { 1: { c: 7 } } } })
		expect(get(target, 'a.b[1].c')).toBe(7)
	})

	it('ignores set and unset on non-object targets and empty paths', () => {
		expect(() => { set(null, 'a', 1); }).not.toThrow()
		expect(() => { set({}, '', 1); }).not.toThrow()
		expect(() => { unset('text', 'a'); }).not.toThrow()
		expect(() => { unset({}, ''); }).not.toThrow()
	})

	it('deletes only the addressed leaf', () => {
		const target: Record<string, unknown> = { a: { b: 1, c: 2 } }
		unset(target, 'a.b')
		expect(target).toEqual({ a: { c: 2 } })
		unset(target, 'a.missing')
		expect(target).toEqual({ a: { c: 2 } })
		unset(target, 'missing.deep')
		expect(target).toEqual({ a: { c: 2 } })
	})
})

describe('lodash-lite predicates and equality', () => {
	it('treats arrays as objects and rejects null, primitives and functions', () => {
		expect(isObject([])).toBe(true)
		expect(isObject({})).toBe(true)
		expect(isObject(null)).toBe(false)
		expect(isObject(1)).toBe(false)
		expect(isObject(() => undefined)).toBe(false)
		expect(isArray([])).toBe(true)
		expect(isArray({})).toBe(false)
	})

	it('narrows primitives by typeof', () => {
		expect(isNumber(Number.NaN)).toBe(true)
		expect(isNumber('1')).toBe(false)
		expect(isString('1')).toBe(true)
		expect(isString(1)).toBe(false)
	})

	it('compares nested objects and arrays structurally', () => {
		expect(isEqual({ a: [1, { b: 2 }] }, { a: [1, { b: 2 }] })).toBe(true)
		expect(isEqual({ a: [1, 2] }, { a: [2, 1] })).toBe(false)
		expect(isEqual({ a: 1 }, { a: 1, b: 2 })).toBe(false)
		expect(isEqual([1, 2], { 0: 1, 1: 2 })).toBe(false)
	})

	it('mirrors lodash NaN equality', () => {
		expect(isEqual(Number.NaN, Number.NaN)).toBe(true)
		expect(isEqual(Number.NaN, 1)).toBe(false)
	})
})

describe('lodash-lite collection helpers', () => {
	it('iterates arrays with numeric keys and objects with string keys', () => {
		const arrayKeys: (string | number)[] = []
		each([10, 20], (_value, key) => { arrayKeys.push(key); })
		expect(arrayKeys).toEqual([0, 1])

		const objectKeys: (string | number)[] = []
		each({ a: 1, b: 2 }, (_value, key) => { objectKeys.push(key); })
		expect(objectKeys).toEqual(['a', 'b'])
	})
})

describe('lodash-lite debounce', () => {
	beforeEach(() => { jest.useFakeTimers(); })
	afterEach(() => { jest.useRealTimers(); })

	it('runs only the trailing call and resolves with its result', async () => {
		const callback = jest.fn((value: number) => value * 2)
		const debounced = debounce(callback, 100)
		void debounced(1)
		const last = debounced(2)
		jest.advanceTimersByTime(99)
		expect(callback).not.toHaveBeenCalled()
		jest.advanceTimersByTime(1)
		expect(callback).toHaveBeenCalledTimes(1)
		expect(callback).toHaveBeenCalledWith(2)
		await expect(last).resolves.toBe(4)
	})

	it('honours maxWait and keeps the latest arguments', async () => {
		const callback = jest.fn((value: number) => value)
		const debounced = debounce(callback, 100, { maxWait: 150 })
		void debounced(1)
		jest.advanceTimersByTime(50)
		void debounced(2)
		jest.advanceTimersByTime(50)
		const last = debounced(3)
		jest.advanceTimersByTime(50)
		expect(callback).toHaveBeenCalledTimes(1)
		expect(callback).toHaveBeenCalledWith(3)
		await expect(last).resolves.toBe(3)
	})

	it('resolves with the async callback value', async () => {
		const debounced = debounce(async (value: number) => value + 1, 10)
		const result = debounced(1)
		jest.advanceTimersByTime(10)
		await expect(result).resolves.toBe(2)
	})

	it('cancels a pending call', async () => {
		const callback = jest.fn((): void => undefined)
		const debounced = debounce(callback, 100)
		const result = debounced()
		debounced.cancel()
		jest.advanceTimersByTime(100)
		expect(callback).not.toHaveBeenCalled()
		await expect(result).resolves.toBeUndefined()
	})

	it('resolves undefined when the callback throws', async () => {
		const debounced = debounce((): number => { throw new Error('boom'); }, 10)
		const result = debounced()
		jest.advanceTimersByTime(10)
		await expect(result).resolves.toBeUndefined()
	})

	it('propagates rejected callback promises', async () => {
		const debounced = debounce(async (): Promise<number> => { throw new Error('boom'); }, 10)
		const result = debounced()
		jest.advanceTimersByTime(10)
		await expect(result).rejects.toThrow('boom')
	})
})

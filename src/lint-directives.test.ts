/**
 * Guards rules the Obsidian catalog validator refuses to see disabled.
 *
 * The validator scans the repository sources and rejects any eslint-disable
 * directive for the typescript-eslint `no-deprecated` rule (reported for
 * McpHub.ts in 1.7.28: "Disabling ... is not allowed"). The plugin therefore
 * solves deprecations with runtime guards instead of suppressions; this suite
 * makes that policy explicit and keeps it from creeping back. Both the
 * directive prefix and the rule id are assembled at runtime so this file does
 * not match itself.
 */
import { readFileSync, readdirSync } from 'fs'
import { join, relative, resolve, sep } from 'path'

const repoRoot = resolve(__dirname, '..')
const RULE = ['@typescript-eslint', 'no-deprecated'].join('/')
const DISABLE_DIRECTIVE = ['eslint', 'disable'].join('-')
const FORBIDDEN = new RegExp(`${DISABLE_DIRECTIVE}[^\\n]*${RULE.replace('-', '\\-')}`)

function listSourceFiles(dir: string): string[] {
	const out: string[] = []
	const walk = (current: string): void => {
		for (const entry of readdirSync(current, { withFileTypes: true })) {
			const full = join(current, entry.name)
			if (entry.isDirectory()) {
				walk(full)
			} else if (/\.(ts|tsx)$/.test(entry.name)) {
				out.push(full)
			}
		}
	}
	walk(dir)
	return out.sort()
}

describe('validator-forbidden eslint disables', () => {
	it('never disables no-deprecated anywhere under src/', () => {
		const offenders: string[] = []
		for (const file of listSourceFiles(join(repoRoot, 'src'))) {
			const lines = readFileSync(file, 'utf8').split(/\r?\n/)
			lines.forEach((line, index) => {
				if (FORBIDDEN.test(line)) {
					const path = relative(repoRoot, file).split(sep).join('/')
					offenders.push(`${path}:${String(index + 1)} ${line.trim()}`)
				}
			})
		}

		expect(offenders).toStrictEqual([])
	})

	it('matches inline and block disable forms only', () => {
		const inline = [`${DISABLE_DIRECTIVE}-next-line ${RULE} -- reason`]
		const block = [`/* ${DISABLE_DIRECTIVE} ${RULE} */`]
		const prose = ['we never suppress', `${RULE} by name, we use a guard`]

		expect(inline.some((line) => FORBIDDEN.test(line))).toBe(true)
		expect(block.some((line) => FORBIDDEN.test(line))).toBe(true)
		expect(prose.some((line) => FORBIDDEN.test(line))).toBe(false)
	})
})

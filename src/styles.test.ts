/**
 * Guards the inline-style burn-down of 1.7.28 (patches 0012/0013).
 *
 * jsdom suites assert which classes reach the DOM, but they cannot see
 * styles.css: deleting a rule there leaves every component suite green while
 * the UI silently loses its layout/colour. This suite closes that gap and
 * checks the contract from both sides:
 *
 *   - every class that replaced an inline style is declared in styles.css;
 *   - every such class is still referenced by a component source.
 *
 * It intentionally does not validate declaration values - stylelint owns CSS
 * correctness, and the visual result is a manual-QA concern.
 */
import { existsSync, readFileSync, readdirSync } from 'fs'
import { join, relative, resolve, sep } from 'path'

const repoRoot = resolve(__dirname, '..')
const stylesPath = join(repoRoot, 'styles.css')

/**
 * Classes introduced when static JSX style attributes moved to styles.css
 * (0012) and when the create-command popover switched to a class + ref effect
 * (0013). Keep this list in sync with those commits: the test fails when a
 * rule or its only usage disappears, which is exactly the regression both
 * patches were about.
 */
const BURNED_DOWN_CLASSES: readonly string[] = [
	'icf-result-list',
	'icf-apply-action',
	'icf-file-input-hidden',
	'icf-chat-editor-transparent',
	'icf-popover--fixed',
	'icf-few-shot-row',
	'icf-few-shot-example',
	'icf-few-shot-block',
	'icf-setting-field-wide',
	'icf-setting-control-block',
	'icf-trigger-value-input',
	'icf-create-command-popover',
	'icf-create-command-popover--hidden',
]

function listComponentSources(dir: string): string[] {
	const out: string[] = []
	const walk = (current: string): void => {
		for (const entry of readdirSync(current, { withFileTypes: true })) {
			const full = join(current, entry.name)
			if (entry.isDirectory()) {
				walk(full)
			} else if (/\.tsx$/.test(entry.name) && !/\.test\.tsx$/.test(entry.name)) {
				// Test files mention class names too; counting them would let a
				// suite keep an orphaned class looking "used".
				out.push(full)
			}
		}
	}
	walk(dir)
	return out.sort()
}

/** "declared in styles.css": a selector for the class exists in some rule. */
function hasRule(css: string, className: string): boolean {
	const selector = new RegExp(`\\.${className}(?![\\w-])[^{}]*\\{`)
	return selector.test(css)
}

/** "used by a component": the class name appears as a token in a .tsx file. */
function isUsedByComponent(sources: readonly string[], className: string): boolean {
	const token = new RegExp(`(^|[^\\w-])${className}($|[^\\w-])`)
	return sources.some((source) => token.test(source))
}

describe('styles.css inline-style burn-down classes', () => {
	const css = existsSync(stylesPath) ? readFileSync(stylesPath, 'utf8') : ''
	const sources = listComponentSources(join(repoRoot, 'src')).map((file) =>
		readFileSync(file, 'utf8'),
	)

	it('declares every class that replaced an inline style', () => {
		expect(existsSync(stylesPath)).toBe(true)

		const missing = BURNED_DOWN_CLASSES.filter((className) => !hasRule(css, className))
		expect(missing).toStrictEqual([])
	})

	it('keeps every such class referenced by a component', () => {
		const orphans = BURNED_DOWN_CLASSES.filter(
			(className) => !isUsedByComponent(sources, className),
		)
		expect(orphans).toStrictEqual([])
	})

	it('lists each class once', () => {
		expect(new Set(BURNED_DOWN_CLASSES).size).toBe(BURNED_DOWN_CLASSES.length)
	})
})

describe('styles.css selector lookup', () => {
	it('does not mistake a longer class name for the listed one', () => {
		const css = '.icf-apply-action-extra {\n\tcolor: red;\n}\n'
		expect(hasRule(css, 'icf-apply-action')).toBe(false)
	})

	it('matches plain, pseudo-class and compound selectors', () => {
		expect(hasRule('.icf-apply-action {\n}\n', 'icf-apply-action')).toBe(true)
		expect(hasRule('.icf-apply-action:hover {\n}\n', 'icf-apply-action')).toBe(true)
		expect(hasRule('.icf-block .icf-apply-action {\n}\n', 'icf-apply-action')).toBe(true)
	})
})

describe('component source lookup', () => {
	it('matches the class as a token, not as part of a longer name', () => {
		expect(isUsedByComponent(['className="icf-apply-action"'], 'icf-apply-action')).toBe(true)
		expect(isUsedByComponent(['className="icf-apply-action-extra"'], 'icf-apply-action')).toBe(false)
	})

	it('skips test files so a suite cannot keep an orphaned class looking used', () => {
		const sources = listComponentSources(join(repoRoot, 'src'))

		expect(sources.length).toBeGreaterThan(0)
		expect(sources.some((source) => /\.test\.tsx$/.test(source))).toBe(false)
	})

	it('reports the repository relative path of the scanned files', () => {
		const sources = listComponentSources(join(repoRoot, 'src'))
		expect(sources.length).toBeGreaterThan(0)
		for (const source of sources) {
			expect(relative(repoRoot, source).split(sep).join('/').startsWith('src/')).toBe(true)
		}
	})
})

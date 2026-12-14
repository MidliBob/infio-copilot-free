# Maintaining Infio Copilot Free

Internal guide for maintainers: repository layout, builds, releases, catalog
submission and the roadmap. Users want features/install? See
[README.md](README.md).

## Project identity

| What | Value |
|---|---|
| Plugin id | `infio-copilot-free` (must equal the plugin folder name) |
| Display name | Infio Copilot Free |
| Author | MidliBob |
| Repository | github.com/MidliBob/infio-copilot-free |
| License | MIT (lineage: Infio Copilot © Felix.D ← Smart Composer © Heesu Suh) |
| Current version | see `manifest.json` / `package.json` / `versions.json` |

Identity strings in code:

- UI css classes and view types use the `icf-` prefix (`icf-chat-view`, …).
- The settings tab id and plugin-folder lookups use the manifest id.
- The PGlite database intentionally keeps the legacy storage name `infio-db`
  (data continuity for upgraders). Do not rename it without a migration plan.
- The Infio *cloud provider* integration (api.infio.app, `infioProvider`,
  `INFIO_BASE_URL`, `use-infio.ts`, the built-in MCP server, the Pro
  modal) was removed in phase 0.1 - the upstream service is dead. New
  installs default to Ollama (chat/insight/apply) and LocalProvider
  (embeddings); stored Infio selections are remapped by the 0.6 settings
  migration.
- `Infio*` identifiers that remain (`InfioSettings`, `parseInfioSettings`,
  `InfioPlugin`, the `infio-db` storage name) are historical type/brand
  names, not service references - keep them for data continuity.

## Build

Requirements: Node 22 (`.nvmrc`), pnpm 12 (matches CI and the release
workflow; `pnpm-workspace.yaml` carries the pnpm 12 settings).

```bash
pnpm install
pnpm build               # tsc -noEmit -skipLibCheck + esbuild production -> main.js
pnpm copy-pglite-assets  # node_modules/@electric-sql/pglite/dist -> pglite-assets/
pnpm test
```

Notes:

- Linux installs must export `ONNXRUNTIME_NODE_INSTALL_CUDA=skip` (both
  workflows do): `onnxruntime-node` 1.21.0 postinstall detects CUDA on
  linux-x64 and downloads GPU binaries from a release asset that returns
  404, which fails `pnpm install`. CI has no GPU, so only the CPU execution
  provider is installed.
- `tsc` needs a lot of heap on small machines:
  `NODE_OPTIONS=--max-old-space-size=6144 pnpm build`.
- PGlite assets are NOT bundled into main.js (that would add ~19 MB and blow
  up esbuild's memory). They ship as separate files and are read at runtime
  from the plugin folder; CDN mirrors (jsDelivr → npmmirror → unpkg) are the
  fallback. When bumping `@electric-sql/pglite`, update the version in three
  places: `package.json`, `PGLITE_CDN_BASES` in `src/pgworker/pglite.worker.ts`
  and `PGLITE_VERSION` in `scripts/copy-pglite-assets.mjs`.
- Locales live in `src/lang/locale/*.ts` and are compiled into the bundle
  (no runtime locale files).
- Inline Web Workers (`*.worker.ts`) are started by
  `esbuild-plugin-inline-worker` as CLASSIC workers
  (`new Worker(blobUrl)`, no `type: 'module'`), while the plugin's own
  worker build defaults to `format: 'esm'`. Any `export` in a worker entry
  (the typed factories both workers carry for TypeScript) then leaves a
  trailing `export{...}` in the blob and the worker dies with
  `Unexpected token 'export'` at start-up — a shipped regression in 1.7.23
  (pglite) and 1.7.24 (both workers), fixed in 1.7.25. `esbuild.config.mjs`
  passes `format: 'iife'` to the plugin and `classicWorkerBlobGuard` parses
  every `node_modules/.cache/esbuild-plugin-inline-worker/*.worker.js`
  after each build, so a future ESM-format worker fails the build instead of
  shipping. Keep the typed default export in the worker entry: it is the
  factory the main thread calls, and the guard covers the build.
- `scripts/mcp-stdio-unref-patch.js` is a build-time vendor patch wired into
  `esbuild.config.mjs`: MCP SDK 1.30.0 closes stdio transports with an
  unguarded `setTimeout(...).unref()`, which throws in the Obsidian renderer
  (DOM `setTimeout` returns a number), aborting the child-process kill
  sequence and orphaning processes on every restart. The plugin rewrites the
  unguarded call sites in the bundled `client/stdio.js` to a typeof-guarded
  helper and prints a build warning if a future SDK changes the call shape.
  Once the SDK guards the call itself the plugin no-ops and can be deleted.
  Regression suite: `scripts/mcp-stdio-unref-patch.test.js`.
- `pnpm test` output must stay free of `● Console` blocks. Suites that exercise
  an error path on purpose (bad HTTP status, unreachable YaCy peer, corrupt
  stored settings, ...) mock the logging facade with
  `jest.mock('<relative path>/logger')` - the manual mock lives in
  `src/utils/__mocks__/logger.ts` - and then assert on
  `jest.mocked(logger).error/warn/info`. A diagnostic that is printed instead of
  asserted on is a diagnostic nobody checks.
- Tests run in parallel: `jest.config.js` pins `maxWorkers: '50%'` (4 workers on
  a 4-core/8-thread dev box, 2 on the 4-vCPU CI runner). The old
  `--runInBand`-only rule was a workaround for the constrained 1 GB sandbox
  (jest-worker failed there with EPERM) and is obsolete on a normal machine.
  Measured on the dev box (Ryzen 5 2400G, 11.4 GB RAM, warm ts-jest cache):
  `--runInBand` 7.5 s wall / ~10% CPU / 0.4 GB node RSS; 4 workers 5.5 s /
  ~65% CPU / 0.95 GB RSS; cold cache 10.5 s vs 8.8 s. Keep `--runInBand` for
  debugging or low-RAM boxes only. Do not switch ts-jest to
  `isolatedModules: true`: it measured the same (~5.7 s) - the cost is module
  loading, not type-checking, and type-checking is `tsc`'s job in the gates
  (`pnpm run type:check` / CI).
- Component suites opt into jsdom per file with a `/** @jest-environment jsdom */`
  docblock (everything else stays on `testEnvironment: 'node'`). `jest.setup.js`
  sets `IS_REACT_ACT_ENVIRONMENT` for React 18 `act`, and
  `src/test-utils/render.tsx` mounts through `createRoot`+`act` — there is no
  testing-library dependency and none is planned. jsdom computes no layout and
  does not apply `styles.css`: assert DOM contracts there (classes, attributes,
  absence of inline styles), and pair any class rename/move with
  `src/styles.test.ts`, which checks both that the rule exists in `styles.css`
  and that a component still uses the class.
- `MermaidBlock.test.tsx` covers the debounced diagram render (success, error
  message + source toggle, non-Error rejection fallback, light/dark theme, click
  → preview tab, toolbar copy). It mocks `mermaid`, `PreviewView` (extends the
  Obsidian `View`), and the App/DarkMode contexts through lazy `mock*`-prefixed
  bindings; the 500 ms debounce runs under fake timers
  (`jest.advanceTimersByTime` + microtask flush). Mermaid types
  `themeVariables` as `any`, so theme assertions read the serialized
  `initialize` call instead of an any-typed property. Note the toolbar's
  lucide copy icon is also an `<svg>`: target the diagram as
  `svg:not(.lucide)`.
- `CreateCommandPopoverPlugin.test.tsx` covers the selection-driven popover
  with real `Selection`/`Range` objects (non-collapsed, collapsed, outside the
  editor, empty client rects) plus stubbed `Range.getClientRects`,
  `getBoundingClientRect` and `offsetWidth` — jsdom has no layout, so the
  ref-effect's `top`/`left` are asserted against `computePopoverPosition`
  (including the left-edge clamp), and scroll / text-content listeners are
  exercised to re-position and hide it. `@lexical/react/LexicalComposerContext`,
  `lexical` and `@lexical/clipboard` are mocked through lazy `mock*`-prefixed
  factories; the click path asserts the nodes from
  `$generateJSONFromSelectedNodes` reach `onCreateCommand` and that unmount
  calls the registered disposers.

## Release checklist

1. Update `CHANGELOG.yaml` (sections `features` / `fixes` / `improvements` /
   `other`; the generator `.github/scripts/get-changelog.js` renders them into
   the release notes).
2. Bump the version in `manifest.json`, `package.json`, `versions.json`
   (`npm run version` syncs manifest+package from versions.json conventions —
   or edit all three by hand and keep them equal).
3. Commit, then tag and push:

   ```bash
   git tag 1.0.1
   git push origin 1.0.1
   ```

4. The `release.yml` workflow (tag push) builds on GitHub, runs tests and
   publishes a release with: plugin zip, `main.js`, `manifest.json`,
   `styles.css`, `pglite-assets/postgres.wasm|postgres.data|vector.tar.gz`.
   The workflow also supports manual runs: Actions → *Release Obsidian
   plugin* → *Run workflow* → enter an existing tag.
5. GitHub Actions on forks start disabled — after any new fork of this repo,
   enable them once (Actions tab → enable workflows).

## Community plugins catalog submission

Planned. Requirements and steps:

1. Public repository with releases and a readable README (done).
2. No telemetry / analytics / self-update (done — removed in 0.8.7 revival).
3. `manifest.json` fields complete; `id` unique across the catalog
   (`infio-copilot-free` verified free at 2026-09).
4. Open a PR adding an entry to `community-plugins.json` in
   `obsidianmd/obsidian-releases` (branch per their CONTRIBUTING, one plugin
   per PR). Expect a review round; keep the plugin policy-clean afterwards.
5. After listing, Obsidian's own updater delivers releases to users; keep
   `versions.json` in sync so minAppVersion mapping stays correct.

## CI

- `ci.yml` runs on pull requests into `master` **and on pushes to `master`**:
  type-check, ESLint ratchet, CSS ratchet, jest tests.
- Lint gate = **ratchet** (`pnpm run lint:ratchet`,
  `scripts/lint-ratchet.mjs`): the pre-existing upstream style debt is frozen
  in `eslint-baseline.json` (per file, per rule; error severity only), and any
  *new* violation fails CI. Since 1.7.9 the toolchain is **ESLint 9 (flat
  config `eslint.config.mjs`) + typescript-eslint 8** (`strictTypeChecked` +
  `projectService`; the old eslintrc, the "unsupported TypeScript" banner and
  the dead css-modules/neverthrow plugin deps are gone). Since 1.7.30 no
  rule is force-tracked off: the four rules that used to be parked at `'off'`
  while their pools were frozen — `no-unsafe-assignment/member-access/call`
  (frozen since 1.5.5) and `no-unnecessary-condition` (frozen in 1.7.9) — are
  regular `'error'` entries in `eslint.config.mjs`, and the forced list in
  `scripts/lint-ratchet.mjs` is gone.
  `no-floating-promises` graduated in 1.7.10 and `no-misused-promises` in
  1.7.12 (all 65 findings fixed: void-wrapped JSX handlers, sync callbacks
  with an inner void-IIFE/`.catch`, explicit null checks instead of Promise
  truthiness tests); both rules are enabled in the config — the intended
  lifecycle for every tracked rule. Two v8 rules (`no-useless-default-assignment`,
  `no-unnecessary-boolean-literal-compare`) were parked until the
  `strictNullChecks` migration (without it they emitted only per-file
  "rule requires strictNullChecks" meta-errors; frozen as debt in 1.7.9 by
  mistake, unfrozen in 1.7.10); the 1.7.21 flip re-enabled both through
  `strictTypeChecked` — their real findings (3 and 0) went into the
  re-frozen baseline. Since the flip the baseline is measured UNDER SNC.
  **It is empty now — 0 findings in 0 files**: the 1.7.21 honest re-freeze
  was 756/137, the pre-flip debt 1891/370; the 1.7.22 burn-down took the
  `no-unsafe-*` aggregate 246 -> 70 and landed at 528/129, the 1.7.23
  series took it to 44 and the baseline to 490/125, the sixteen-patch
  1.7.24 series took the aggregate to 0 and the baseline to 318/95, the
  1.7.25 hotfix repaired the inline workers without touching the ratchet,
  the twelve-patch 1.7.26 series took `no-unnecessary-condition`
  141 -> 0 and the baseline to 159/56, the eight-patch 1.7.27 series
  took `consistent-type-assertions` 42 -> 0 and the baseline to 99/41, and
  the thirteen-patch 1.7.28 series burned the remaining 99 findings to
  **0/0** — each shrink a plain `--update --batch=14`).
  `pnpm run lint` no longer reports errors: after 1.7.28 the only output is
  `consistent-type-definitions`/`react-hooks` warnings, and the ratchet
  rejects every new error against the empty baseline. The 1.7.29 catalog
  hotfix kept the baseline empty: it removed the only inline disable of
  `no-deprecated` and replaced it with a guarded namespace access. The
  1.7.30 infra patch enabled the four formerly force-tracked rules in the
  config; the baseline stayed 0/0.
- Keeping the baseline empty: fix violations in a file/module, then shrink
  the baseline in the same commit: `node scripts/lint-ratchet.mjs --update`
  (the script prints the improvements it saw and reminds you). There is
  nothing left to force-track or graduate: `eslint-baseline.json` is
  `{"files": {}}`, every rule is on in `eslint.config.mjs`, and any new
  error is a regression. `pnpm run lint` is the raw view (errors now, not
  just warnings, for the four former debt rules).
- **Catalog-validator constraint (since 1.7.29):** the Obsidian catalog
  validator rejects any source-level `eslint-disable` of
  `@typescript-eslint/no-deprecated` ("Disabling … is not allowed"), so
  deprecations are solved with runtime guards, never with a suppression
  directive. The one deprecated API the plugin still needs is the MCP SDK's
  legacy `SSEClientTransport` (the SDK deprecates it but documents it as
  required while servers migrate): `src/core/mcp/legacy-sse.ts` reads the
  constructor from the module namespace with `Reflect.get` and narrows it
  with a construct-signature type guard, and `src/lint-directives.test.ts`
  fails if such a disable ever returns. Do not reintroduce a directive
  there; the other inline disables in `src/` are for unrelated rules.
- CSS gate = the same **ratchet** pattern (`pnpm run lint:css:ratchet`,
  `scripts/stylelint-ratchet.mjs`, since 1.7.0): the rule set lives in
  `.stylelintrc.json` — correctness rules (invalid hex, duplicate selectors,
  empty blocks, unknown units/properties/pseudo-classes/at-rules, calc
  spacing, duplicate properties with fallback tolerance, …) plus
  `declaration-no-important`, the phase-3 target. The pre-existing debt is
  frozen in `stylelint-baseline.json` (per file, per rule; 316 violations in
  `styles.css` at the freeze: 311 `!important`, 4 `no-duplicate-selectors`,
  1 `block-no-empty` — every other enabled rule is at zero). New violations
  fail CI; burn-downs shrink the baseline in the same commit
  (`node scripts/stylelint-ratchet.mjs --update`). `pnpm run lint:css` shows
  the raw stylelint picture with line numbers (red until the debt burns
  down — that is expected). Note: the stylelint CLI prints its report to
  stderr when run through `pnpm exec`; the ratchet script uses the Node API
  and is not affected. `declaration-no-important` reached **zero** in 1.7.5
  (burn-down history: ROADMAP.md, phase 3): the only `!important` left in
  `styles.css` are the documented exceptions below — do not disable the
  rule, keep the gate; new flags are allowed only via this registry. The
  baseline itself reached **zero** in 1.7.17 — the last two
  `no-duplicate-selectors` findings (the duplicate `.icf-popover ul` and
  `.icf-popover li:hover` rules) were merged with byte-identical computed
  values, so the ratchet now guards a stylesheet with no frozen debt at
  all.
- stylelint exceptions with written justification (scoped
  `stylelint-disable` comments inside `styles.css`; policy: a new exception
  is allowed only as a scoped disable + an entry in this list, everything
  else stays ratchet debt):
  - KaTeX math overrides (`.icf-markdown .katex …`, 20 declarations,
    reclassified in 1.7.3): they must beat KaTeX's own stylesheet, which
    Obsidian bundles inside `app.css`, for the accessible HTML/MathML
    split — the clip/hide pattern is KaTeX's standard technique, and
    dropping the `!important` flags there would require per-engine math
    rendering tests for no user-visible gain. The disable is scoped to
    `declaration-no-important` around the KaTeX region only.
- `tsconfig.json` has **`noImplicitThis: true`** (since 1.6.16) — do not
  revert it: `ThisType<>` contextual typing (used by the `Object.assign`
  bootstrap in `main.desktop.ts`) only works with this flag, and without it
  `this` in assigned/literal methods degrades to `any`, which the ratchet
  counts as `no-unsafe-*` regressions. The whole project compiles cleanly
  with the flag on (`pnpm type:check`).
- `tsconfig.json` has **`strictNullChecks: true`** (since the 1.7.21 flip;
  the 1.7.20 series burned the 156-error tsc debt down first) — do not
  revert it: `eslint-baseline.json` is frozen UNDER SNC (the 1.7.21
  re-freeze; the 1.7.28 series burned it to 0/0).
  Flipping back would resurrect ~1150 phantom
  `no-unnecessary-condition` findings against that baseline (the ratchet
  would fail on almost every file), and the two re-enabled rules would
  degrade to per-file "rule requires strictNullChecks" meta-errors again.

## Declarative settings migration (phase 3, item 1)

Since 1.7.6 the settings tab supports the Obsidian 1.13+ declarative
Settings API (`getSettingDefinitions()`), in the dual-support mode of the
official migration guide (Path B):

- On 1.13+ the host calls `InfioSettingTab.getSettingDefinitions()` and
  **skips `display()`**; on older hosts the definitions are never called
  and `display()` renders exactly as before. No runtime version detection
  is needed — do not add any. Since 1.7.8 the manifest declares
  `minAppVersion: 1.13.0` (the honest floor: the catalog validator's
  `obsidianmd/no-unsupported-api` compared ~170 API sites against the
  fictional upstream 0.15.0), so the dual-support `display()` path is a
  defensive legacy, not an installable configuration.
- The definition tree lives in `src/settings/declarative.ts`
  (`buildSettingDefinitions(host)`), built against a structural host
  interface so it unit-tests without the React tree. Order of items MUST
  match the order of `display()` sections. Wave 1.1 shape: About =
  full-width `render` row at the top (not searchable — it is not a
  setting); Model parameters = `page` with five inline native controls;
  Chat behavior = inline `group`; the other five sections = `page` items
  whose factory mounts the legacy renderers with `embedded = true`.
- **Lazy inheritance contract (critical):** `SettingPage` does not exist
  on pre-1.13 hosts, so `class ... extends SettingPage` MUST NEVER be
  evaluated at module scope — only inside `createSectionPage()`'s
  factory body, which pre-1.13 hosts never invoke. A top-level extends
  crashed plugin load on older hosts (fixed in 1.7.7).
- The four imperative section renderers take `embedded?: boolean`: when
  true (declarative pages) they skip their own heading rows and the
  `icf-collapsible-*` fold chrome — the page navigation row is the
  heading; the legacy `display()` path calls them without the flag and
  keeps the folds.
- Controls bind **dotted paths**: `getControlValue`/`setControlValue`
  resolve them with `readSettingPath`/`writeSettingPath`, and every write
  goes through `InfioSettingsSchema.safeParse` (`parseSettingsCandidate`)
  before `plugin.setSettings` — an invalid value is rejected with a
  `logger.warn`, never persisted. Keep this guard: it is the only thing
  standing between the host UI and the zod contract.
- Control `min`/`max`/`step` MUST mirror `modelOptionsSchema` (and future
  schemas) exactly — adding a stricter bound than the schema is a behavior
  change, adding a looser one lets the safeParse guard reject silently.
- New i18n keys: page/group/ control names reuse existing
  `settings.*` keys; wave 1 added `settings.PluginInfo.title` and
  `settings.Models.title` (en/ru/zh-cn in sync, the completeness test
  enforces it).
- Migrating the next section (wave 2+): replace its `legacyPage(...)`
  entry with a `group` of `control`/`render` definitions, extend the unit
  tests (structure + keys + bounds), and check whether the section's
  renderer becomes dead code (then delete it and its React component).
  `render` callbacks receive an Obsidian `Setting` row and may return a
  cleanup function — use them for React-mounted rows until the section is
  fully native.
- Known wave-1 limitation (same as the legacy path, tracked): React
  section renderers create a fresh `createRoot` per mount and never
  unmount previous roots; `SectionPage.display()/hide()` empty the
  container like the tab always did. Root lifecycle gets proper cleanup
  as sections go native.
- `obsidian` devDependency carries the API types (1.13.1+); bumping it
  further is safe only with a full `pnpm type:check` pass.
- Low-memory machines: a single type-aware ESLint process over the whole
  `src/` needs several GB of heap (with typescript-eslint 8 + projectService
  even a 4 GB heap can be killed on constrained machines). Use
  `pnpm run lint:ratchet -- --batch=14` to lint in chunks; if child batches
  still die, drop to `--batch=4..8`. For a one-off full re-measure on a small
  box, drive the ratchet's child mode (`--files-from`/`--emit-json`) over
  consecutive ~30-file slices of the sorted `src/` list and merge the JSONs —
  that is how the 1.7.9 baseline (3350/364) was produced; the 1.7.21
  re-freeze (756/137) was a plain `--update --batch=14` on a 1 GB box.
- `strictNullChecks` migration probe (1.7.20 spike — **historical**: the
  migration was executed in 1.7.20/1.7.21, and the probe's
  single-occurrence assert on `"strictNullChecks": false` now fails by
  design against the flipped tsconfig, protecting it from accidental
  runs): `scripts/snc-probe.mjs` measured the migration cost without
  changing any committed config. The tsc
  side runs `tsc --noEmit --skipLibCheck --strictNullChecks` and reports
  total/per-code/per-file counts (the code fixes the flag flip requires);
  the ESLint side temporarily flips `"strictNullChecks": false` in
  `tsconfig.json` (single-occurrence assert; restored in a `finally` — the
  script never calls `process.exit` inside the try, and if the probe is
  killed anyway, `git checkout tsconfig.json` restores it), then drives the
  ratchet engine (at the 1.7.20 time: repo flat config + the four then
  force-tracked rules + the two rules parked in 1.7.10, which emit real
  findings only under SNC — the forced list is gone since 1.7.30) in child
  batches and reports: how much of the frozen `no-unnecessary-condition`
  pool evaporates, what the parked rules would freeze as real debt, every
  other per-file/per-rule drift, and the exact re-freeze preview
  (`--report-json` for machine-readable output; `--files-from` without
  `--emit-json` probes a subset with an honestly scoped report).
  Low-memory recipe: `NODE_OPTIONS=--max-old-space-size=950` for the tsc
  side, `--batch=4` under `--max-old-space-size=800` for the ESLint side
  (both verified on a 1 GB sandbox). Sandbox spike numbers (tree of 1.7.19):
  tsc = **156 errors in 38 files** (TS2322 52, TS2345 47, TS18049/18047/
  18048 39, TS2531/2532 12, TS2578 2 — two `@ts-expect-error` directives
  become unnecessary, TS2769 2, misc 2; top files: parse-icf-block 31,
  ChatView 17, api.ts 17, rag-engine 12, prompt-generator 10); ESLint
  sample (McpHub, prompt-generator, vector-manager, ChatView, helpers —
  149 findings of the 1367 pool): `no-unnecessary-condition` loses ~74%
  in the sample (58→27, 33→2, 16→5, 40→5, 2→0), the two parked rules
  produce ~0 real findings (1 in the sample), and SNC re-exposes a small
  honest drift for the re-freeze (`restrict-template-expressions` +10
  across two files — graduated pre-SNC in 1.7.13, `no-unsafe-call` +1,
  bonuses −2). Run the FULL probe on the maintainer machine before
  deciding (ground truth for the re-freeze, the 1.7.9 method). Migration
  order (EXECUTED): the 1.7.20 series fixed the 156 tsc errors module by
  module (25 patches → 2, both deferred `TS2578` over the PromptGenerator
  constructor calls) → the 1.7.21 atomic flip removed the two directives,
  re-enabled the two parked rules in `eslint.config.mjs` and honestly
  re-froze `eslint-baseline.json` under SNC (1891/370 → **756/137**:
  `no-unnecessary-condition` 1363 → 214 — 84% of the pool were SNC
  phantoms, 233 files fully clean; `restrict-template-expressions`
  0 → 18 honest drift frozen; `no-unsafe-*` aggregate 245 → 240;
  boolean-literal-compare exactly the predicted 3,
  useless-default-assignment 0) → burn the shrunken pools.

## Validator warnings with written justification

For catalog submission the Obsidian plugin validator must reach zero
*errors*; warnings are acceptable only with a written rationale. The
ones that cannot be fixed by construction are recorded here:

- `fetch`, `globalThis` and bare `setTimeout/clearTimeout` inside
  `src/embedworker/*` and `src/pgworker/*`: Web Workers have neither
  Obsidian's `requestUrl` nor a `window`; workers use the platform
  primitives by design (comments in place mark each spot).
- `globalThis` in `src/utils/logger.ts`: the logging facade must work
  in the main thread AND in workers, where `window` does not exist.
- The stage-2 `fetch` in `src/utils/ollama.ts`: an intentional
  reproduction of the renderer transport to detect OLLAMA_ORIGINS
  (CORS) blocks; `requestUrl` bypasses CORS and cannot detect them.

Deliberately deferred to planned releases (the burn-down register):
**nothing is left**. The 1.7.28 thirteen-patch series burned the last 99
findings (all measured UNDER `strictNullChecks`): `ban-ts-comment` 10 -> 0
(the last six `@ts-nocheck` markers plus one dead `@ts-ignore`),
`restrict-plus-operands` 23 -> 0, `prefer-regexp-exec` 10 -> 0,
`no-deprecated` 6 -> 0, `no-inline-styles` 40 -> 0 and the ten-finding
tail (`restrict-template-expressions` 2, `no-unnecessary-template-expression`
2, `unbound-method` 2, `sort-imports` 2,
`use-unknown-in-catch-callback-variable` 1, `prefer-const` 1) —
so `eslint-baseline.json` is now `{"files": {}}` and any new error fails CI
without frozen debt. Three earlier pools were **struck from this register**
before it emptied: the `no-unsafe-*`/`any` debt (the 1.7.24 series, 44 → 0
and `no-explicit-any` 16 → 0), `no-unnecessary-condition` (the 1.7.26
series, 141 → 0) and `consistent-type-assertions` (the 1.7.27 series,
42 → 0 — the rule no longer appears in the baseline at all), see the
history below. `no-useless-default-assignment` is active with an empty
baseline (any appearance is blocked), as is every other rule now.
`ts-suppressions` shrank 13 -> 2 markers in the same series: only the two
described `@ts-expect-error` directives remain (`src/core/mcp/McpHub.ts`,
`src/pgworker/pglite-subpaths.d.ts`); no `@ts-nocheck`/`@ts-ignore` is left
in `src/`.
Done and struck from this register: the declarative Settings API
(1.7.6–1.7.8), the typescript-eslint v8 / ESLint 9 flat-config migration
(1.7.9), `no-floating-promises` — the first graduated rule (fixed and
enabled in 1.7.10) — and the first three rules graduated by pure fix in
1.7.11: `prefer-reduce-type-parameter`, `no-unused-expressions`,
`only-throw-error` (already active through `strictTypeChecked`, their zeroed
counters are simply gone from the baseline; the ratchet rejects any
reappearance), `no-misused-promises` — all 65 async-handler findings
fixed and the rule enabled in the config (1.7.12),
`restrict-template-expressions` — all 296 interpolation findings burned
with `String()` wraps (1.7.13), and `no-confusing-void-expression` +
`no-unnecessary-type-conversion` — the 130 shorthand-arrow and 95
redundant-conversion findings burned in one pass (1.7.16); the last three
were already active through `strictTypeChecked` since 1.7.9, their counters
are gone from the baseline, and `no-unused-vars` — all 57 findings burned
in the 1.7.18 five-patch series (optional catch bindings, dropped
interface-impl parameters with their freed imports, three dead functions
deleted, trailing-parameter trims with call-site updates; the single
deliberate relaxation — `argsIgnorePattern: '^_'` for arity-blocked
base-class methods — is documented in eslint.config.mjs; active through
`strictTypeChecked` since 1.7.9, counters gone from the baseline), and
`no-base-to-string` — all 27 findings burned in the 1.7.19 three-patch
series (unknown-stringification unified through `extractErrorMessage`
with a JSON fallback for plain objects, `t()` interpolation via a local
`stringifyParam`, the provably no-op `fewShotExamples` sorts removed,
Markdown children through the new `childrenToString` helper), plus a
−3 measurement correction for counts the 1.7.18 dead-function removal
had silently retired; active through `strictTypeChecked` since 1.7.9,
counters gone from the baseline), and the `strictNullChecks` migration
itself — the 1.7.20 25-patch series (tsc 156 → 2) plus the 1.7.21 atomic
flip (both deferred `TS2578` directives removed, the two parked rules
re-enabled, `ts-suppressions` 32 → 30 markers, `eslint-baseline.json`
honestly re-frozen under SNC: 1891/370 → 756/137), and the `no-unsafe-*`
/ `no-explicit-any` debt — all 44 + 16 findings burned by the
sixteen-patch 1.7.24 series (module by module: config, ChatView,
string-similarity typings, SearchInputWithActions, tool-groups, McpHubView,
prompt-generator, settings schemas, EmbeddingManager, type-only batch,
mention/unified, ollama/InsightView/WorkspaceEditModal,
workspace/search/provider pickers, dead custom-system-prompt removal,
LexicalMenu, ModelSelect; `eslint-baseline.json` 490/125 → 318/95,
`ts-suppressions` 26 → 19 markers), then `no-unnecessary-condition` —
all 141 findings burned by the twelve-patch 1.7.26 series (McpHub,
ModelProviderSettings, vector repository/schema, main.desktop, three UI
files, diff/search utils, settings schemes, EmbeddingManager worker,
prod batch, youtube/InlineEdit/web-search, embed.worker, and the
21-file tail; `eslint-baseline.json` 318/95 → 159/56), then
`consistent-type-assertions` — all 42 findings burned by the eight-patch
1.7.27 series (lodash-lite 16; openai-message-adapter + SettingTab 8
casts and 6 `@ts-ignore`; openai-compatible + OnMutationPlugin 4;
open-settings-modal + video-detector 4; insight-manager 2 casts and 2
non-null assertions; three tail casts; four tail files with adjacent
`unbound-method`/`prefer-regexp-exec`/unnecessary-* fixes; and
`database/json/base.ts`, where `JSON.parse as T` became an abstract
`parseRow` with zod schemas for the five repositories;
`eslint-baseline.json` 159/56 → 99/41, `ts-suppressions` 19 → 13), and the
remaining default debt — `ban-ts-comment` 10, `restrict-plus-operands` 23,
`prefer-regexp-exec` 10, `no-deprecated` 6, `no-inline-styles` 40 and the
ten-finding tail — by the thirteen-patch 1.7.28 series (two dead modules
removed — `McpServerManager.ts` and the commented-out POC extractor in
`extract-text.ts`; the render-plugin `@ts-nocheck` cluster burned; the MCP
transport plan extracted into a tested `remote-transport.ts` and the SSE
legacy path isolated; static styles moved to `styles.css` and the
create-command popover switched to a ref effect; `eslint-baseline.json`
99/41 → **0/0**, `ts-suppressions` 13 → 2; tests 502 → 574 in 63 suites, the first
jsdom component layer and the CSS presence guard), and the 1.7.29 catalog
hotfix replaced the only `no-deprecated` disable with a guarded namespace
access (`src/core/mcp/legacy-sse.ts`, tests → 581 in 65 suites), and the
1.7.30 infra patch enabled the four formerly force-tracked rules
(`no-unsafe-assignment/member-access/call`, `no-unnecessary-condition`) in
`eslint.config.mjs` and removed the forced list from the ratchet. The
1.7.25 hotfix in between fixed the inline-worker blob format (a 1.7.23
regression: the plugin's worker build defaulted to ESM while the blob is
started as a classic worker); see `classicWorkerBlobGuard` in
`esbuild.config.mjs`.
Remaining phase-3 lint work: the default debt is gone and, since 1.7.30, all
rules are on in `eslint.config.mjs` (no forced list in the ratchet, empty
baseline). What is left on the lint track is the separate
`eslint-plugin-obsidianmd` evaluation (the catalog review set) as a tracked
increment. Regression cover for the CSS/JSX burn-down now comes from
`src/styles.test.ts` and the jsdom component suites (see the test notes
above), not from a frozen baseline.

## Roadmap

See [ROADMAP.md](ROADMAP.md) — it is the single source of truth for release
planning (this section used to duplicate it and rotted).

## History pointer

- 0.8.7 “revival”: PGlite assets shipped locally + CDN fallback (upstream
  fetched them from a dead host — plugin was bricked for everyone), telemetry
  removed, model-picker crash fixed, Infio 401 spam fixed, complete Russian
  locale, CI repaired.
- 1.0.0: rebrand to an independent project (`infio-copilot-free`, `icf-*`
  namespace, docs rewrite).

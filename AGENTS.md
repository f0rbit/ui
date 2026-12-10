# @f0rbit/ui

A minimal, composable UI component library for SolidJS. Single-package repo (not a monorepo) — components live flat under `src/components/`, barrel-exported from `src/index.tsx`. See `README.md` for philosophy, usage, and the component list.

## Layout

```
src/
├── components/        # SolidJS components, kebab-case filenames (button.tsx, chip-input.tsx, ...) + <name>.test.tsx
│                      # mini-chart-scale.ts: pure scale/format helpers, documented on the MiniChart page
├── styles/
│   ├── tokens.ts      # THE token source: light + dark values authored once (+ tokens.test.ts)
│   ├── tokens.contrast.test.ts  # WCAG ratios for every documented pair, both themes
│   ├── components/    # one CSS file per component (button.css, ...) + _base.css for shared rules
│   ├── reset.css
│   ├── utilities.css
│   └── starlight.css  # standalone, not in styles.css
└── index.tsx          # Public barrel — every export goes through here (incl. `tokens`, `TokenName`)
test/
├── setup.ts           # bun test preload (happy-dom + Solid browser build + Solid JSX)
├── catalog.test.ts    # README / llms.txt component lists == src/index.tsx exports
├── ssr.ts             # SSR smoke runner (`bun run test:ssr`) — NOT a bun test file
├── ssr-cases.tsx      # one minimal render per exported component
└── tsconfig.json      # typechecks test/ (root tsconfig is rootDir: src)
docs/                  # Astro + Starlight documentation site (separate bun install: `cd docs && bun install`)
scripts/
├── css-sources.js     # renders tokens.ts → CSS/JSON, concatenates components/*.css (shared by both scripts)
├── build-css.js       # writes dist/*.css, dist/styles.css (layered), dist/tokens.json
├── component-catalog.js  # src/index.tsx exports → catalog (shared by the llms + README generator)
├── generate-llm-docs.js  # writes llms.txt, llms-full.txt, llms.mdx and README's component list; --check diffs
├── gate.sh            # `bun run gate`
├── lint-files.sh      # `bun run lint:files <paths…>`
├── test-files.sh      # `bun run test:files <paths…>`
└── fmt-files.sh       # `bun run fmt:files <paths…>`
CHANGELOG.md           # per-release notes + migration table
```

`tsup` bundles a single entry (`src/index.tsx`) into `dist/index.js` + `dist/server.js` — component filenames are an internal implementation detail, not part of the published surface. `package.json` `exports` exposes `.`, `./styles*` and `./tokens.json`.

### Tokens and CSS build

- **`src/styles/tokens.ts` is the only place a token value is written.** A plain string is theme-independent; `{ light, dark }` is themed. `bun scripts/build-css.js` renders `dist/tokens.css` (`:root` with every token, then the themed tokens under `@media (prefers-color-scheme: dark) :root:not([data-theme="light"])` AND `:root[data-theme="dark"]` — the dark declarations are rendered once and reused, so those two blocks are byte-equal apart from the selector; `tokens.test.ts` asserts it) and `dist/tokens.json` (`{ light, dark }`, every token resolved per theme — devpad's `check-tokens` reads this). `TokenName` is `keyof` the definitions, so it is the generated union in `dist/index.d.ts`. There is no `src/styles/tokens.css` any more — never add one back by hand.
- Tones are triplets `--{success,error,warning,info,neutral}-{bg,fg,border}`. `-bg` is a surface, `-fg` is text, `-border` is an edge. The bare `--success`/`--error`/... names were removed in 0.2.0 (no aliases) — they were the source of the bg-as-text bug class.
- **Component CSS: one file per component in `src/styles/components/<component>.css`**, plain top-level rules (no `@layer` wrapper, no indentation for it). The build wraps them all in ONE `@layer components { }`, `_base.css` first then alphabetical, and writes `dist/components.css` (the `./styles/components` export) plus the combined `dist/styles.css`. A new component adds its own file — no registration step. Because files concatenate alphabetically, never rely on source order to beat an equal-specificity rule in ANOTHER component's file; raise specificity or co-locate.
- Build scripts run under **bun**, not node (`build:css`, `build:llm`), because `css-sources.js` imports `tokens.ts` directly. They stay `.js` so the typed ESLint layer (which only covers `ts_files`) doesn't need a scripts tsconfig.

## Scripts

```bash
bun install               # install dependencies (docs/ needs its own: cd docs && bun install)
bun run gate              # full verification, fail-fast: f0rbit-lint check → typecheck → test → test:ssr
                          #   → check:docs → lint → lint:sh → fmt:check → build
bun run typecheck         # tsc --noEmit (src) + tsc -p test
bun run test              # bun test (DOM harness, contrast test, catalog drift)
bun run test:ssr          # server-render every exported component (generate: "ssr")
bun run check:docs        # fail if llms.txt / llms-full.txt / llms.mdx / README list are stale
bun run build             # tsup + CSS build
bun run build:llm         # regenerate llms.* and the README component list from src/index.tsx
bun run dev               # tsup --watch
bun run lint              # oxlint . && eslint .
bun run lint:fix          # oxlint --fix . && eslint --fix .
bun run lint:files a.tsx b.ts  # oxlint + eslint + oxfmt --check on just those files
bun run test:files a.test.tsx  # bun test on just those files
bun run fmt:files a.tsx        # oxfmt on just those files
bun run fmt               # oxfmt .
bun run fmt:check         # oxfmt --check .
bun run docs / docs:dev / docs:build   # all run docs:sync first: docs resolve @f0rbit/ui through a COPY
                          #   in docs/node_modules (file:..), so it is refreshed before every run. Never alias
                          #   @f0rbit/ui to ../src in docs/astro.config.mjs: compiling the source in the docs
                          #   build breaks Solid hydration (islands drop children / never open).
```

### Project verbs

- `gate` = `scripts/gate.sh` (above). `smoke`/`check`/`deploy` don't apply to a library.
- **There is no `ship` script.** The sanctioned fallback is `~/.config/opencode/tools/ship <pr#> --release v<version>` (e.g. `--release v0.2.0`): CI poll → merge → wait for the publish. Bump `package.json` `version` and add a `CHANGELOG.md` section in the PR.

### Adding a component

1. `src/components/<name>.tsx` + `<name>.test.tsx` + `src/styles/components/<name>.css`.
2. Export it (and its types) from `src/index.tsx`.
3. Add a case to `test/ssr-cases.tsx` — `test:ssr` fails for an exported component without one.
4. Add `docs/src/content/docs/components/<name>.mdx` (frontmatter `description:` feeds llms.txt and README), a demo in `docs/src/components/demos/`, and a `docs/src/data/components.ts` entry (the PropsTable reads it).
5. `bun run build:llm`, then `bun run gate`.

## Tests

```bash
bun test                                   # everything (also `bun run test`); CI runs it
bun test src/components/badge.test.tsx     # one file
```

Tests live next to their subject (`src/components/<name>.test.tsx`, `src/styles/tokens.test.ts`). The harness is `bunfig.toml`'s `[test] preload = ["./test/setup.ts"]`, which does three things — all needed, none optional:

1. **DOM**: `@happy-dom/global-registrator` registers window/document globals (`happy-dom` pinned alongside).
2. **Solid's browser build**: bun resolves `solid-js` with the `node` condition → `dist/server.js`, where `render()` is a no-op and `createEffect` never runs. `--conditions=browser` works on the CLI but NOT from `bunfig.toml` (tried `[test]`, `[run]`, top-level — all ignored), and runtime-plugin `onResolve` is never called for bare package imports. So the preload uses `onLoad` on `solid-js/{,web/,store/}dist/server.js` and replaces each with `export * from ".../dist/dev.js"` — every importer (components, `solid-js/web`'s own internal `import "solid-js"`, the testing library) ends up on ONE browser dev copy.
3. **Solid JSX**: bun's built-in TSX transform emits React-style calls; an `onLoad` for `src|test/**/*.tsx` runs `@babel/core` with `babel-preset-solid` (`generate: "dom"`) + `@babel/preset-typescript`. These are explicit exact-pinned devDeps (plus `@types/babel__core`), not transitive borrowings from `esbuild-plugin-solid`.

Harness gotchas:

- **Portalled content** (Modal, Toaster, Popover panels) renders outside `rendered.container` — query it via `within(rendered.baseElement)` (or `document.body`).
- **`--focus-ring` is two box-shadows** (`0 0 0 2px var(--bg), 0 0 0 4px var(--focus)`); it is clipped by `overflow: hidden` parents. For an inset focus (table cells, list rows) use `outline: 2px solid var(--focus); outline-offset: -2px` instead.
- **Polymorphic href/button components** (e.g. `Tab`) render through `<Dynamic component={href ? "a" : "button"}>` with props typed `Omit<JSX.HTMLAttributes<HTMLElement>, "ref">` — a `ref` typed for one element doesn't fit both.
- **SSR is a separate runner.** The preload forces `generate: "dom"` and Solid's browser build for every `bun test` file, so `test/ssr.ts` is a plain `bun` script that registers its own `generate: "ssr"` babel plugin and keeps Solid's server build.
- **zsh**: pass file lists as arrays (`files=(a.tsx b.tsx); bun run lint:files "${files[@]}"`) — an unquoted `$files` string is not word-split in zsh.
- **testing-library role queries exclude `[hidden]` subtrees** (collapsed NavGroup bodies) — query collapsed content via `[data-*]` attributes instead.
- **`createUniqueId()` returns dash-containing ids like `cl-3`** — derive id bases from a rendered attribute in tests instead of parsing the id.

Writing a component test: `import { render, cleanup, fireEvent } from "@solidjs/testing-library"`, `afterEach(cleanup)`, `const screen = render(() => <Comp ... />)` then `screen.getByRole(...)` — don't destructure query methods off the render result (`@typescript-eslint/unbound-method`). No mocks (`no-test-mocks` is error-tier): inject fakes through props. Verified on bun 1.4.4 and CI's 1.3.13.

## Lint & format

Toolchain is `@f0rbit/lint` (exact-pinned in `package.json`, no `^`/`~`) — see `~/dev/lint/AGENTS.md` for the umbrella model (oxlint fast gate → thin typed ESLint layer → oxfmt formatting).

- `eslint.config.ts` calls `define_lint_config({ naming: "camelCase", package_name: "@f0rbit/ui", module_resolution: "bundler", ... })`. `"bundler"` mode is required here (not the default `"node-esm"`) because tsup/bundler-resolved imports are extensionless by convention — `import-x/extensions` would otherwise demand `.ts`/`.tsx` suffixes that don't match how this repo actually imports.
- **Filenames are kebab-case** (`unicorn/filename-case` via oxlint), including component files — `Button.tsx` → `button.tsx`. Exported symbol names are unaffected (components stay PascalCase: `Button`, `Card`, ...) — the 0.1.4 `.tsx` naming-convention carve-out in `@f0rbit/lint` allows PascalCase for component functions/consts while everything else (locals, parameters) follows the base convention.
- **In short: `const` = camelCase everywhere (UPPER_CASE is also accepted for module-level constants), `let` and parameters = snake_case.**
- **Use `.at(i)` for indexed reads**, not `arr[i]`: the tsconfig has no `noUncheckedIndexedAccess`, so `arr[i]` types as defined and `no-unnecessary-condition` then flags the guard you need; `.at(i)` is honestly `T | undefined`.
- **Numbers in template literals need `String(n)`** (`restrict-template-expressions`).
- **Base naming convention, regardless of the `camelCase` preset**: `let` variables and function parameters are always `snake_case` (e.g. `input_ref`, `parent_id`). Only function names and `const` declarations follow the repo's `naming` preset (`camelCase` here). This is a `@f0rbit/lint` factory-wide convention, not ui-specific — see `packages/eslint-config/src/presets.ts` in the `lint` repo. Destructured object parameters count as parameters (`{ scroll_left }`), even though they look like `const` bindings; a plain `const` in the same function body is still camelCase (`maxScroll`).
- **Exceptions are config-scoped, not comment-scoped.** Repo-specific allowlists go in `overrides` as `files`-scoped blocks in `eslint.config.ts`, with a why-comment at the site. Inline `eslint-disable` needs a description and unused directives are errors — avoid them; prefer fixing the code or adding a scoped override.
- **Solid `ref={var}` shorthand trips oxlint's `no-unassigned-vars`** — oxlint's static analysis doesn't understand that Solid's JSX ref-assignment desugars to an implicit assignment at compile time; a bare `let x: T | undefined` with only `ref={x}` looks like `x` is never assigned. Fix: use the callback form `ref={(el) => (x = el)}` instead of the shorthand — every ref in this codebase does this now.
- `.git-blame-ignore-revs` lists the oxfmt normalization squash commit — configure your local git to use it (`git config blame.ignoreRevsFile .git-blame-ignore-revs`) so `git blame` skips the formatting-only diff.

### 0.3.0 rollout (lint-rules-v2, task 3.4)

Bumped `@f0rbit/lint` 0.1.4 → 0.3.0 (spans the 0.2.0 and 0.3.0 rule waves in one jump). New error-tier rules: `no-test-mocks`, `require-schema-at-boundary`, `@typescript-eslint/consistent-type-definitions`, `no-console`. New warn+graduation-tier rules: `no-ambient-effects`, `prefer-pipe`.

- **Per-rule delta at adoption:** `consistent-type-definitions` — 33 exported prop `interface`s across 22 component files autofixed to `type` aliases (the only real delta). `no-test-mocks`, `require-schema-at-boundary`, `no-console`, `no-ambient-effects`, `prefer-pipe` — 0 hits. At the time this repo had no test suite, no `JSON.parse`/fetch-`Body.json()` boundary code, and no ambient `Date.now()`/`Math.random()` reads in `src/` — components are pure render functions.
- **`no-console` needs no override for `scripts/*.js`** — the typed ESLint layer (which carries `no-console`) scopes to `ts_files` (`**/*.ts`, `**/*.tsx`, `.mts`, `.cts`) only; plain `.js` build scripts (`scripts/build-css.js`, `scripts/generate-llm-docs.js`) fall outside that glob entirely, and oxlint's canonical config has no `no-console` rule at all. Their `console.log` calls are exempt by file extension, not by a config override — don't add one speculatively.
- **interface→type d.ts surface note (augmentation-risk verdict: none, safe to convert all)**: surveyed all 33 exported prop interfaces plus README/docs for any documented `declare module` / interface-merging consumer pattern — found none. All are ordinary one-way `extends` (either `JSX.*Attributes<...>` or plain shape) with no consumer-facing augmentation contract. Autofix converted every one to `type X = { ... } & JSX.SomeAttributes<...>` (or a bare object type where there was no `extends`). Verified via a before/after `bun run build` d.ts diff: the bundled `export { ... }` statement in `dist/index.d.ts` is byte-identical before and after (same names, same `type`/value markers, same order) — zero export renames, value-level API unchanged. This is a pre-1.0 type-level-only breaking change (consumers relying on declaration merging against these prop types would break); noted in the PR body per the plan's breaking-changes section.
- Autofix (`eslint --fix`) leaves the closing brace of a converted type without a trailing semicolon — always run `bun run fmt` (oxfmt) immediately after `lint:fix` when this rule fires, before `fmt:check`.

## Tokens contrast

`src/styles/tokens.contrast.test.ts` computes WCAG ratios straight from `tokens.ts` (OKLCH → OKLab → linear sRGB, per-channel clipped — the audit's maths, and it reproduces the audit's published numbers). It resolves `var()` and `color-mix(in oklab|oklch, …)` itself and composites translucent tints (`--primary-tint-*`) over their surface in gamma sRGB. Text pairs need 4.5:1, UI boundaries (primary edge, focus) 3:1, in both themes. A fixture with dark `--fg-faint` at 60% must fail at ~3.80:1 — that test proves the checker isn't reading the wrong file. Adding a documented pair = one line in `documentedPairs`; `CONTRAST_REPORT=1 bun test src/styles/tokens.contrast.test.ts` prints the table. Never lower a threshold to pass — change the token.

## Docs

- `docs/` is a separate Astro/Starlight project with its own `bun install`. `astro.config.mjs` aliases `@f0rbit/ui` to `../src/index.tsx`, because the `file:..` dependency is a COPY made at install time and goes stale on every edit. Styles come from `../dist/*.css`, so `docs:build` runs `bun run build` first.
- Every Button in docs/demos must pass `variant` (it's required); destructive = `variant="secondary" tone="error"`; a raw primary is `class="btn btn-primary"`.
- Light/dark: demos render inside `DemoContainer` and follow the site's theme toggle (`data-theme`).

## CI

`.github/workflows/ci.yml` — single `test` job: `bun install --frozen-lockfile`, `f0rbit-lint check`, typecheck, `bun test`, `test:ssr`, `check:docs`, lint + `lint:sh`, `fmt:check`, build. Bun is pinned to `1.3.13` (1.3.14 segfaults — known issue tracked across the f0rbit repos, see `pulse`/`lint` CI).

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
├── typecheck-files.sh # `bun run typecheck:files <paths…>`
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

## 0.4.0 patterns — anchored overlays, row states, touch

- **Anchored overlays use the top layer.** `src/components/anchor.ts` holds a pure `place()` (unit-tested geometry) and `anchorPanel()`, which sets `popover="manual"` _imperatively_ on open, so SSR markup is unchanged. Never use `position: fixed` for anchoring: a transform, filter, `contain` or `container-type` ancestor becomes its containing block (exactly the multi-pane layouts this exists for). Never portal a panel to `body`: Modal's focus trap and Popover's outside-click `contains()` need DOM descent.
- **The UA `[popover]` sheet** (`inset: 0; margin: auto; overflow: auto; padding; border; color: CanvasText`) must be reset on `:popover-open`, and `min-width: 100%` means the viewport there — use the `--anchor-width` hook instead. Same bug class as `<dialog>`'s UA padding and colour.
- **happy-dom 21 has no `showPopover` and no layout:** bun tests exercise only the fallback path. Top-layer behaviour is proved by docs-shots checks (`popover-escape-clip`, `popover-transform`, `dropdown-flip`, `dropdown-in-modal`).
- **Escape inside a Modal:** Modal listens on `document` (bubble phase). An overlay that can live inside a Modal must hold Escape _before_ Modal sees it — with a native keydown listener on its own wrapper node (Popover, Dropdown), calling `stopPropagation()` only when it actually closed something. Never use a capture-phase document listener (it pre-empts overlays nested inside the panel) and never Solid's delegated `onKeyDown` (it runs at `document`).
- **Touch targets never change visuals** — the owner wants the compact look on every device. All coarse-pointer rules are ONE block in `_base.css`: `position: relative` on the hosts plus a transparent `::after { inset: var(--tap-ext) }`, where `--tap-ext: min(0px, (100% - var(--tap-target)) / 2)`; the `%` resolves per inset side, so each axis grows centred only when it is short. Never add `min-*`, padding or size under `pointer: coarse`.
  - **Axis rule:** contiguous rows (list rows, segmented items) don't extend along their stacking axis.
  - **Adjacent-button rule:** adjacent buttons don't extend into each other, including through Tooltip/Popover/Dropdown wrappers and Pagination `li`s.
  - **Destructive-adjacent rule:** Badge remove never covers its own chip label.
  - **Can't extend:** scroll containers (Tabs) clip extensions, and replaced elements (Input/Select) can't host `::after`; Slider stays at its 1.25rem box (owner decision, 0.5.0).
  - **docs-shots:** touch checks use `hasTouch + isMobile`, assert `matchMedia("(pointer: coarse)")` first, compare rects against a fine-pointer run (`compareFine`), and probe hits with `elementFromPoint`.
- **Row-state recipes:** hover = `--bg-alt`; keyboard highlight or focus on any row (Dropdown `:focus-visible`, CommandPalette `[aria-selected]`, MultiSelect `[data-highlighted]`, NavItem, ListRow) = `--bg-alt` + `outline: 2px solid var(--focus); outline-offset: -2px`; current/selected = `--primary-tint-active`. No accent bars anywhere. `.dropdown-item.active` means "selected" only.
- **Pressed:** `.btn[aria-pressed="true"]` = the 14% `--btn-tone` wash, latched, tone-coloured text, 18% while also hovered. It keys on the attribute, so a raw `aria-pressed` gets the look and the `pressed` prop wins over it.
- **Icons:** every glyph renders through `Svg` in `icon.tsx` (24-grid, stroke 2, `aria-hidden`, `class="icon"`); public glyphs are `Icon*` with a 16px default. Don't inline a new `<svg>` in a component. Chevron `facing` is `"right" | "down"` only — use the `Icon*` set for other glyphs.
- **Modal `onClose` collides with the native `<dialog>` `onClose` event** in the props intersection — a component that wraps Modal and owns its close path (AlertDialog) must `Omit<…, "onClose">` from the attrs it forwards.
- **Modal focus order:** `[autofocus]` → the first focusable that isn't `.modal-close` → the dialog. The trap treats the dialog itself as "before first".
- **CommandPalette:** `rank` is the only matching hook. `order="group"` (default) orders groups by their best score, ties by first appearance with ungrouped first; the default rank (all 0) reproduces input order.
- **Docs catalog:** `test/catalog.test.ts` requires a `docs/src/data/components.ts` entry named after the FIRST capitalised export of each `./components/*` export block in `src/index.tsx` (e.g. `IconClose` for `icon.tsx`). Order the export blocks with that in mind.
- **Known gap:** the coarse `::after` hit area sits on the host's padding box (it stops 1px short of the border). Accepted.

## 0.4.1 patterns — tooltip anchoring, optical centring

- **Tooltip is anchored like Popover:** `anchorPanel()` on open, `align: "center"` added to `AnchorAlign` for the trigger-centred bubble (`place()` clamps it like start/end). The UA `[popover]` sheet reset lives in `tooltip.css` (`:popover-open` resets position/inset/margin **and `transform: none`** — the fallback's `translateX(-50%)` would offset the pinned bubble); the closed bubble is hidden by the `hidden` attribute plus the UA's not-open popover rule.
- **Font-fallback gotcha for metric work:** `document.fonts.check()` reports `true` for uninstalled families — use CDP `CSS.getPlatformFontsForNode` for the truth. On a stock mac the `--font` stack resolves to **Helvetica** (neue-haas-grotesk-text/Inter are not installed), whose hhea metrics put cap-height ink ~0.3px above the line-box centre.
- **Optical text centring pattern:** `text-box: trim-both cap alphabetic` on the label span behind `@supports`, with the item's `min-height` set to `line-height + vertical padding + border` so trimming the line box does not shrink the control (`align-items: center` then centres the cap-height band). Measure with a playwright ink-bounds pixel scan (`measureText` canvas metrics lie about what renders); Chrome's flex containers do NOT apply `text-box` to their anonymous text — it must target a real element (`.segmented-label`), so Badge (text is an anonymous flex item) cannot use this pattern without a markup change.

## Trailing-control fields (NumberInput / Combobox / DatePicker)

One recipe: the field wrapper (`.number-input`, `.combobox-field`, `.date-picker-field`) owns the
chrome — `--field-bg`, 1px `--field-border`, `--radius`, `overflow: hidden`, edges via
`:focus-within` and hover/error — and every trailing control (steppers, clear ×, calendar trigger)
is a full-height inner `.btn` with `border-inline-start: 1px solid var(--border)`, `width: 1.75rem`,
`height: 100%`, radius 0. The inner input is bare (`border: 0; background: transparent`).

- **input.css concatenates after combobox.css and date-picker.css** (alphabetical), so bare-input
  overrides need raised specificity (`.combobox-field > .input`, `.date-picker-field .date-picker-input`);
  a same-specificity `.date-picker-input` rule silently loses — the all-four-corners bug the
  DatePicker critic crop showed.
- **Coarse-pointer tap bands for the inner buttons need no `_base.css` rule**: the inline-start band
  is clamped by a PLAIN (non-media) rule in the component css
  (`.combobox-clear::after, .date-picker-trigger::after { inset-inline-start: 0 }`) that beats `_base.css`'s earlier coarse
  block by source order, and the outer band is clipped by the wrapper's `overflow: hidden`.
- Panels of Combobox/DatePicker anchor to the field WRAPPER (`trigger: () => field_ref`), so the
  panel aligns with the field's start edge, not a trailing control inside it.
- `label` on these fields is the accessible name only; demos wrap them in `FormField` for a visible
  label (the `<label>` has no `for`, so nothing is double-labelled).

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
bun run typecheck:files a.tsx b.ts  # run every tsc project and keep only the diagnostics for
                           #   those paths — exits non-zero only when they have errors (tsc has
                           #   no per-file mode; unrelated project errors are filtered out)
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
- **ssr-cases keys must be exported component names.** `ssr.ts` fails both on a missing case for any exported PascalCase function (so a second component in one module — AccordionItem beside Accordion — needs its own case) and on a case key that isn't an export; variant keys like `"Tree (renderBody)"` belong in hydration-cases only.
- **JSX-prop slots that render conditionally MUST go through `slot()`** (`src/components/slot.ts`): `const t = slot(() => props.trailing); <Show when={t.filled()}>{t()}</Show>`. Reading `props.x` in both `when` and the body compiles fine and only fails as a hydration-key mismatch (Combobox `trailing`, 0.5.0). Every component with such a slot needs a hydration case that fills it.
- **`slot()` resolves JSX under its creation owner.** A slot that must see a context provider (ContextMenu's `menu` under `MenuContext.Provider`) has to be created inside an inner component rendered beneath the provider. Inside it, write `when={open()}`, never `when={open}`: an accessor is a truthy function, so the `Show` would always render.
- **Collapsible/Accordion closed items render no children on the server** (`<Show when={isOpen()}>` inside the always-rendered `.collapsible-content`). Hydration checks can only assert the open item's content and the trigger label — a closed item's text is absent from the markup by design.
- **Discriminated-union JSX props don't reject another member's keys.** With `Props = A | B`, an object literal that matches A passes excess-property checking if the extra key exists in ANY member — so `onCommit` compiled fine on a select-only `Combobox`. Enforce mode-exclusive handlers with `onCommit?: never` on the other member (the key then exists everywhere, but every member's value check fails). The resulting union-mismatch error is reported at the JSX opening-tag line, so a `@ts-expect-error` proving the mismatch goes above `<Comp`, not above the attribute.
- **zsh**: pass file lists as arrays (`files=(a.tsx b.tsx); bun run lint:files "${files[@]}"`) — an unquoted `$files` string is not word-split in zsh.
- **testing-library role queries exclude `[hidden]` subtrees** (collapsed NavGroup bodies) — query collapsed content via `[data-*]` attributes instead.
- **Nested `role="group"` inside a treeitem (Tree #38) changes accessible-name computation** — a parent treeitem's name now includes its descendants' labels, so `getByRole("treeitem", { name })` is ambiguous; query rows by `[data-tree-id]` (`container.querySelector`) in tests.
- **`createUniqueId()` returns dash-containing ids like `cl-3`** — derive id bases from a rendered attribute in tests instead of parsing the id.
- **Solid `<For>` children run once per kept item** — pass row lists as accessors (`each={rows()}` where `rows` is a memo), never captured arrays; a new array object re-keys every row and rebuilds it (the 0.4.0 palette bug).
- **happy-dom fires no `change` when a disabled native input is clicked** — so "disabled option is skipped" can be asserted behaviourally (click, expect no `onChange`), not just via the attribute.
- **Solid's DOM-build `ref` runs before the element's children are inserted.** A ref callback that needs the children (e.g. Toolbar's initial roving tabindex) re-applies once via `queueMicrotask`, and tests `await Promise.resolve()` before asserting.
- **happy-dom 21 throws on `matches(":popover-open")`.** Tests that exercise `anchorPanel`'s top-layer path patch `showPopover` on the instance and detach the panel before teardown, so the `isConnected` guard short-circuits. With no layout there are no `ResizeObserver` callbacks: trigger re-placement with `window.dispatchEvent(new Event("scroll"))`. `window.innerWidth`/`innerHeight` are settable.
- **`functional/*` lint bans `try`/`catch`/`finally` and `throw` everywhere, including tests and scripts** (`functional/no-try-statements`, `no-throw-statements`). Handle a rejected promise with a two-argument `.then(onFulfilled, onRejected)`. Put patch-and-restore tests last in the file, with ordered inline cleanup.
- **happy-dom's `focus()` fires no bubbling `focusin`.** Focus logic that relies on `focusin` also needs a capture-phase `focus` listener on the wrapper; real browsers fire both.
- **Pointer handlers that call `setPointerCapture`** need the type `(event: PointerEvent & { currentTarget: HTMLElement })`. Otherwise `currentTarget` is `EventTarget` and typed lint flags `no-unsafe-call`.
- **Read range/number inputs with `Number(input.value)`**, not `valueAsNumber` (unreliable in happy-dom). A `let` captured from a callback narrows to its initial `null` under TS control-flow analysis — push into an array instead.
- **Typed input assertions:** `getByRole` returns `HTMLElement`, and casting to `HTMLInputElement` trips the typed lint layer — use `container.querySelector<HTMLInputElement>(…)` to read `.checked`/`.value`.
- **Never pretty-print DOM nodes in test assertions** — `expect(el).toBeNull()` dumps the whole owner graph on failure. Compare booleans and ids instead (`el === null`, `el.id === "…"`).

Writing a component test: `import { render, cleanup, fireEvent } from "@solidjs/testing-library"`, `afterEach(cleanup)`, `const screen = render(() => <Comp ... />)` then `screen.getByRole(...)` — don't destructure query methods off the render result (`@typescript-eslint/unbound-method`). No mocks (`no-test-mocks` is error-tier): inject fakes through props. Verified on bun 1.4.4 and CI's 1.3.13.

## Lint & format

Toolchain is `@f0rbit/lint` (exact-pinned in `package.json`, no `^`/`~`) — see `~/dev/lint/AGENTS.md` for the umbrella model (oxlint fast gate → thin typed ESLint layer → oxfmt formatting).

- `eslint.config.ts` calls `define_lint_config({ naming: "camelCase", package_name: "@f0rbit/ui", module_resolution: "bundler", ... })`. `"bundler"` mode is required here (not the default `"node-esm"`) because tsup/bundler-resolved imports are extensionless by convention — `import-x/extensions` would otherwise demand `.ts`/`.tsx` suffixes that don't match how this repo actually imports.
- **Filenames are kebab-case** (`unicorn/filename-case` via oxlint), including component files — `Button.tsx` → `button.tsx`. Exported symbol names are unaffected (components stay PascalCase: `Button`, `Card`, ...) — the 0.1.4 `.tsx` naming-convention carve-out in `@f0rbit/lint` allows PascalCase for component functions/consts while everything else (locals, parameters) follows the base convention.
- **In short: `const` = camelCase everywhere (UPPER_CASE is also accepted for module-level constants), `let` and parameters = snake_case.**
- **Use `.at(i)` for indexed reads**, not `arr[i]`: the tsconfig has no `noUncheckedIndexedAccess`, so `arr[i]` types as defined and `no-unnecessary-condition` then flags the guard you need; `.at(i)` is honestly `T | undefined`.
- **Numbers in template literals need `String(n)`** (`restrict-template-expressions`).
- **`splitProps` on a discriminated-union props type can only list keys present on EVERY member** (`keyof` of a union is the intersection), so a key unique to one mode (`collapsible` on the single Accordion) is rejected — don't loosen the public union; dispatch in the exported component to two internal mode components (`props.type === "multiple" ? <InternalMultiple {...props}/> : <InternalSingle {...props}/>`, ternary narrows) and splitProps on each concrete type.
- **Annotate callback params passed to generic helpers** (e.g. `rank.ts`'s `substringRank`: write `(c: Command) => …`, not `(c) => …`) — unannotated, `T` infers `any` and `restrict-template-expressions` errors on the template literal inside the callback.
- **`lint:files` runs `oxfmt --check`, it doesn't write** — run `fmt:files` first, then `lint:files`, `test:files`, `typecheck`.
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

- `docs/` is a separate Astro/Starlight project with its own `bun install`. It resolves `@f0rbit/ui` through the `file:..` dependency, a COPY made at install time — `docs:sync` refreshes it before every docs run (never alias it to `../src`; see Scripts). Styles come from `../dist/*.css`, so `docs:build` runs `bun run build` first.
- Every Button in docs/demos must pass `variant` (it's required); destructive = `variant="secondary" tone="error"`; a raw primary is `class="btn btn-primary"`.
- Light/dark: demos render inside `DemoContainer` and follow the site's theme toggle (`data-theme`).
- Demos for controlled components must wire every close path (`onCancel`/`onClose`/`onConfirm`) back into their `open` signal. Demos are neither typechecked nor run by `gate`, so a missing import or a demo that never closes only surfaces in docs-shots.
- docs-shots conventions: call `settle(page)` (two frames + 250ms) before reading computed style or hit-testing after any interaction — `reducedMotion` shortens transitions, it doesn't remove them. Corner hit probes are 3px inset (a 1px inset falls outside a 4px border-radius and doesn't hit-test even on fine pointers). `noSteal` skips disabled and `pointer-events: none` controls, and tolerates the later sibling of a stacked Checkbox/Toggle pair (D5 rule 4; e.g. a `.stack-sm` column, whose gap is below the spacing rule). Locate demos by id hooks, never `nth` locators. `--only <name>` selects pages, interaction shots AND checks by name (0.5.0), and `--keep-going` runs every selected check and reports all failures at the end instead of stopping at the first crashed one (measure failures were always collected; `--keep-going` is about a Playwright timeout inside `prepare`/`measure`, reported as `crashed:`). `Check` supports `touch`, `compareFine` and `prepare`.

## CI

`.github/workflows/ci.yml` — single `test` job: `bun install --frozen-lockfile`, `f0rbit-lint check`, typecheck, `bun test`, `test:ssr`, `check:docs`, lint + `lint:sh`, `fmt:check`, build. Bun is pinned to `1.3.13` (1.3.14 segfaults — known issue tracked across the f0rbit repos, see `pulse`/`lint` CI).

## Solid 2 port notes (Phase 0.5, first-wave findings)

- **`class` prop is `ClassValue` in 2.0** (`string | number | boolean | Record<string, boolean | undefined> | ClassValue[]` — `@solidjs/web/types/jsx.d.ts:924`). Template-literal `classes()` builders (`\`toolbar ${x} ${props.class ?? ""}\``) and `.filter(Boolean).join(" ")` fail `restrict-template-expressions`/`no-base-to-string`. The D2 "string builders stay" carve-out does not survive this type widening — convert builders to the array form instead: `class={["toolbar", { "toolbar-vertical": vertical() }, props.class]}`. Applied to toolbar.tsx + tabs.tsx; expect the same fix in every other component.
- **`type JSX` comes from `@solidjs/web`** — solid-js no longer exports a JSX namespace. Primitives (`omit`, `onSettled`, `untrack`, `flush`) stay on `solid-js`.
- **`dynamic()` unions work**: `const Tag = dynamic<"button" | "a">(() => …)` with a mixed-attr spread (`type`/`href`/`disabled`) typechecks — the union's excess-property relaxation covers attrs present in either member.
- **`onSettled`** returns `void | (() => void)` and runs after children are attached — it replaces the Toolbar/NavList `queueMicrotask` re-apply hacks verbatim (no timing workaround needed).
- **SVG prop types:** `JSX.SvgSVGAttributes<T>` (element-specific, includes `PresentationSVGAttributes` like `fill`) still exists in `@solidjs/web` and is the right type for props forwarded to a root `<svg>`. The bare `JSX.SVGAttributes<T>` is "global `SVGElement` interface keys only" and LACKS `fill`/`stroke` — a mechanical rename of `SvgSVGAttributes` → `SVGAttributes` breaks any component whose consumers override `fill` (icon.tsx's `IconBookmark`).
- **`style` may be `false`** (`JSX.CSSProperties | string | false`): helpers that merge a tone into `props.style` must handle the `false` member (`button.tsx`'s `toneStyle`).
- **`runWithOwner` returns `T`**, not `T | undefined` — drop the `?? …` / `!` guards that 1.x forced.
- **Boolean ARIA goes through `ariaBool`** (`aria.ts`): `false` would *remove* an attribute in 2.0, and `@solidjs/web` types ARIA booleans as `"true" | "false"` (Popover's trigger `aria-expanded` prop type is now exactly that). Omit-when-false stays `x ? "true" : undefined`.
- **Default-less contexts become nullable contexts** (`createContext<T | null>(null)`): a default-less context throws on read without a Provider (Tab outside Tabs under Astro islands, ModalHeader outside Modal). Providers are `<Ctx value={…}>`, not `<Ctx.Provider>`.
- **`REACTIVE_WRITE_IN_OWNED_SCOPE`:** a child writing parent state during render moves into `onSettled` (Tab registering with Tabs). A test's `createRoot` that writes signals needs `createSignal(v, { ownedWrite: true })`.
- **`<dialog>` forbids `tabindex` in JSX** — set `dialog.tabIndex = -1` as a DOM property (Modal).
- **An `onSettled` callback must not return a setter's value** (it is read as the cleanup function): wrap the write in braces.
- **Tests need `flush()` between state toggles.** Writes batch per frame, so a close + reopen in one flush nets to the committed value and the effect never re-runs. `onSettled`/effect applies are scheduled: flush after mount (`test/solid.ts`'s `render`/`fireEvent` already do; raw `createRoot` tests call `flush()`).
- **`slot()` needs an up-front `createRoot(() => getOwner())` scope**, not the caller's owner, so the resolved slot survives the reactive scope that first read it (see `slot.ts`).
- **A planted top-level `props.x` read is NOT diagnosed** in 2.0.5 (`props` reads are lazy getters); a top-level *signal* read in a component body is (`STRICT_READ_UNTRACKED`, fails the test through `test/setup.ts`). That is the planted-regression drill for the diagnostics gate.
- **SSR post-processing of markup is dead.** 1.x `Select` patched `selected` into the server string; in 2.0 bind `value` directly on `<select>` (the compiler emits `ssrSelect`) and let `<option>`s render *beneath it as `props.children`* so `ssrOption` finds the select's owner. A `children()` memo above the select resolves the options outside it (no `selected`, and the hydration keys drift). Check every other component that string-patches SSR output.
- **Server and client must create the same owners before an element** or its hydration key drifts (`Hydration key miss for "1"`). `createEffect` allocates an owner on both sides, so in a component with a server/client branch (Textarea, Select) register the effects *before* the `isServer` branch. The `children()` memo likewise allocates ids; render `props.children` directly where the server needs it under a specific owner.
- **`useAnchoredPanel` reads the trigger/panel refs in the effect's APPLY, not its compute.** The compute runs before the open panel's `<Show>` body exists (the ref is still `undefined`), so a ref captured in the compute silently skips anchoring *and* the focus-into-panel step. The refs are plain variables, so the apply reading them is not an untracked-read diagnostic; a signal-backed accessor is.
- **Test environment quirks:** happy-dom's `textContent = 0` writes `""` (patched in `test/setup.ts`, so `<span>{0}</span>` renders `0`); `MutationObserver` callbacks (Select's option-change re-sync) land a task later, so tests `await` a `setTimeout(0)`.
- **The hydration runner's two sides must compile with the same `dev` flag** (`test/hydration.ts` compiles the server child and the client both with `dev: true`): dev adds owner/key bookkeeping, and an asymmetric pair breaks keys for any rendered `<Show>`.
- **Build: `bun --bun tsup`** (the esbuild plugin and `solid-compile.ts` use `Bun.*`; plain `tsup` runs under node and fails with `Bun is not defined`). The `.jsx` builds (`solid` condition) need `esbuild` option `jsx: "preserve"` set explicitly in `tsup.config.ts` — tsup does not forward tsconfig's `jsx`, and without it esbuild lowers the JSX to `React.createElement` (invisible in `dist/*.js`, and fatal for an Astro/Vite consumer). Always assert `grep -c "React.createElement" dist/*.jsx` is 0.

## Astro 7 probe (Phase 0.6, spike/astro)

- **The `file:../..` dep is a COPY, not a link** (same as docs): `spike/astro/node_modules/@f0rbit/ui` snapshots the worktree root at install time. After any later rebuild of `dist/`, re-run `(cd spike/astro && bun install)` or the site keeps consuming stale dist output.
- **Run order matters:** `UI_ENTRY=spike/entry.tsx bun run build` (packed spike build) BEFORE `(cd spike/astro && bun install)` (copies the fresh dist) BEFORE `bun spike/probe.ts` (which runs `astro build` itself, serves `spike/astro/dist` with Bun.serve and drives Playwright; `SKIP_BUILD=1` skips its astro build).
- **Tabs across islands:** the documented Astro pattern in `src/components/tabs.tsx` is replicated verbatim in `spike/astro/src/pages/index.astro` — Tabs/TabList/Tab/TabPanel each carry `client:load`; Tabs' DOM discovery (data attributes + MutationObserver) is the only writer because the islands share no context. `TabPanel` SSR renders `hidden` (no context → never active), so island hydration order vs Tabs' first `updateTabs` determines the initial panel visibility — that race is exactly what the probe's `b1` check measures.
- **Astro islands need a DEFAULT export** (`export default function …`); a named export fails the build with `MISSING_EXPORT`. Keep element ids unique: the probe's `<section id>` once shared `probe-select` with the `<select>`, so `getElementById` read the section.
- **probe.ts is not linted/typechecked** (`spike/**` is ignored by oxlint/eslint/oxfmt and lives in no tsconfig project; `typecheck:files` trivially passes). Playwright resolves from the ROOT node_modules — keep `playwright` in the root devDeps while the spike exists.

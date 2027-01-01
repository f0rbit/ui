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
├── setup.ts           # bun test preload: happy-dom, Solid dev browser builds, JSX via solid-compile, diagnostics gate
├── solid.ts           # test facade: render/cleanup/screen + a fireEvent that flushes (import from here, not @solidjs/testing-library)
├── ssr.ts             # SSR smoke runner (`bun run test:ssr`) — NOT a bun test file
├── ssr-cases.tsx      # one minimal render per exported component
├── hydration.ts       # hydration harness (`bun run test:hydration`) — server render in a child process, hydrate in happy-dom
├── hydration-cases.tsx # JSX-in-every-slot cases + checks asserted on server markup and the hydrated DOM
├── catalog.test.ts    # README / llms.txt component lists == src/index.tsx exports
└── tsconfig.json      # typechecks test/ (root tsconfig is rootDir: src)
docs/                  # Astro + Starlight documentation site (separate bun install: `cd docs && bun install`)
scripts/
├── css-sources.js     # renders tokens.ts → CSS/JSON, concatenates components/*.css (shared by both scripts)
├── build-css.js       # writes dist/*.css, dist/styles.css (layered), dist/tokens.json
├── component-catalog.js  # src/index.tsx exports → catalog (shared by the llms + README generator)
├── generate-llm-docs.js  # writes llms.txt, llms-full.txt, llms.mdx and README's component list; --check diffs
├── solid-compile.ts   # the ONE Solid JSX compile function (bun preload, SSR/hydration runners, tsup plugin)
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

## Docs kit (`src/starlight`, `src/landing`)

- Both ship as source and are excluded from the root `tsc` run (their virtual modules only resolve inside Astro). Their `.ts`/`.tsx` files are typechecked, and typed-linted, through `test/tsconfig.json`; a new `.ts`/`.tsx` file outside its `include` globs is checked by nothing. `.astro` files and `pages.json.ts` are not typechecked by the root.
- `starlight/index.ts` and `starlight/check-samples.ts` are also built to `dist/starlight/` (Node ESM + types) by the `kit` config in `tsup.config.ts`.
- **Fixture sites (`bun test/kit/run.ts`, in the gate after `build`):** run `bun run build` first, because each fixture in `test/kit/` installs the packed tarball in a temp copy. `--only starlight|plain|app|<check>` narrows it, `--keep` keeps the copies. The checks run in Chromium then WebKit, so both must be installed (`bunx playwright install chromium webkit`); `--browser` picks one. Firefox 150 hangs at launch on the Mac (sandbox errors), so it isn't a default.
- `astro check` skips `node_modules`, so `run.ts` copies the kit sources into each site to type check them.
- The link check runs in `astro:build:done`, before `@astrojs/sitemap` writes its files, so `rel="sitemap"` links are not checked.
- `check_samples` doesn't fail on blocks that don't parse: read its `unparsed` count.
- The plugin adds `@f0rbit/ui/styles` to `customCss`: the page jump palette is a library component and is unusable unstyled.
- `docs-kit.css` is in the `components` layer, which the library's `utilities` outrank: undoing a utility (Starlight's `.sr-only` words) has to sit in `@layer utilities`.
- Give grouped `ApiTable`s `client:load`. A `client:visible` one shows unfiltered rows until scrolled to, then shrinks, which leaves outline jumps short.
- WebKit's default Tab reaches only selects, inputs and summaries, not links or buttons: walk those with Alt+Tab. It doesn't focus a clicked button either, so there is no focus to give back after a pointer-opened menu.
- Disclosure markers are the Lucide chevron, drawn by `docs-kit.css` on every `<summary>` in article content and the outline (`checks/disclosure.ts` fails a native one). A forced-colours block repaints masks and transparent borders: name a system colour.
- `DataTable` redraws every row for a new `rows` array, even with the same entries. In WebKit that moves a scrolled page, so keep the array stable across hydration.
- The search handoff clicks Starlight's button and fills Pagefind's input synchronously (the palette has closed and flushed first). Verified in Chromium and WebKit.
- `--sl-color-gray-5` maps to `--bg-alt`, a surface, but Starlight also draws lines with it. Article table rows are re-ruled in `--border`; quote, `<details>`, tab, link card and file tree lines still use it.

## 0.4.0 patterns — anchored overlays, row states, touch

- **Anchored overlays use the top layer.** `src/components/anchor.ts` holds a pure `place()` (unit-tested geometry) and `anchorPanel()`, which sets `popover="manual"` _imperatively_ on open, so SSR markup is unchanged. Never use `position: fixed` for anchoring: a transform, filter, `contain` or `container-type` ancestor becomes its containing block (exactly the multi-pane layouts this exists for). Never portal a panel to `body`: Modal's focus trap and Popover's outside-click `contains()` need DOM descent.
- **The UA `[popover]` sheet** (`inset: 0; margin: auto; overflow: auto; padding; border; color: CanvasText`) must be reset on `:popover-open`, and `min-width: 100%` means the viewport there — use the `--anchor-width` hook instead. Same bug class as `<dialog>`'s UA padding and colour.
- **Open panels follow their trigger by polling.** No observer reports an element moving, so `anchorPanel` reads the trigger's rect every frame while open and re-places only when it changed, or after a scroll, window resize or panel resize. A disconnected or `display: none` trigger holds the last position. The same loop reopens a popover that a DOM move closed (no `moveBefore`) and returns focus to it, so cleanup is the only thing that may close one. A test that patches `showPopover` and steps frames must patch the instance's `matches` for `:popover-open` too. A browser check for this must disable scroll anchoring, or the compensating scroll hides a regression.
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
- **Icons:** every glyph renders through `Svg` in `icon.tsx` (24-grid, stroke 2, `aria-hidden`, `class="icon"`); public glyphs are `Icon*` with a 16px default. Don't inline a new `<svg>` in a component. Never draw an icon with a Unicode character or emoji (`check_glyphs` fails the gate): glyph paths live once in `icon-paths.ts`, copied from Lucide, for `Icon*`, `Icon.astro` and the docs-kit CSS masks. In Astro, an icon after a word is `word<Icon … attach />`: a `&nbsp;` before an icon does not stop a wrap. `svg` is `display: block` (reset), so a Solid icon inside running text needs `display: inline-block`. Chevron `facing` is `"right" | "down"` only — use the `Icon*` set for other glyphs.
- **Modal `onClose` collides with the native `<dialog>` `onClose` event** in the props intersection — a component that wraps Modal and owns its close path (AlertDialog) must `Omit<…, "onClose">` from the attrs it forwards.
- **Modal focus order:** `[autofocus]` → the first focusable that isn't `.modal-close` → the dialog. The trap treats the dialog itself as "before first".
- **CommandPalette:** `rank` is the only matching hook. `order="group"` (default) orders groups by their best score, ties by first appearance with ungrouped first; the default rank (all 0) reproduces input order. Enter calls `preventDefault`: closing refocuses the opener during the keydown, which would otherwise press it and reopen (only a real browser shows this: `palette-enter-no-reopen`). `queryAction` closes and `flush()`es before `onRun`.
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
- `label` on these fields follows the 1.0 label rule: the accessible name, rendered as a visible
  caption (`.field-caption`) unless `hideLabel` is set. Demos pass `hideLabel` in dense sections
  instead of wrapping in `FormField`.

## Tier 3 patterns (1.1.0) — DataTable, JsonTree, LogViewer

- **UI SDK decision:** not adopted. Its default `dist/*.js` is DOM-compiled (`template`/`insert` are `notSup` in `@solidjs/web`'s server build) and SSR works only via the `solid` condition; it costs ~24 KB gz minimum per widget and its betas change keys. Revisit criteria live in `.plans/tier3-and-ui-sdk.html` (AD1). Borrow its "Tested Behavior" lists as test checklists.
- **Windowing:** every virtualised component goes through `virtual-window.ts` with a fixed px `rowHeight` mirrored into one CSS var (`--data-table-row-height`, `--log-row-height`). Compute scroll bounds; never read `scrollHeight` (happy-dom has no layout). The initial window is a pure function of the initial `scrollTop`, so SSR and hydration agree. Keep the window object referentially stable across scrolls inside one band (the plain-closure `let` pattern above).
- **Sticky inside a rounded table:** `overflow: hidden` on a table makes it a scroll container, so a sticky `th` sticks to the table. Virtual DataTable moves border and radius to `.data-table-scroll`.
- **Sort determinism:** collate with `Intl.Collator("en", { numeric: true })`, never the default locale — server and client must sort identically or hydration keys drift.
- **`aria-selected` isn't valid on plain table rows:** DataTable selection state lives on the row checkbox, and the look on `.data-table-row-selected`.
- **`color-scheme` lives in `reset.css`** under the same selectors as the dark tokens (`DARK_MEDIA_SELECTOR` inside the media query, `DARK_ATTRIBUTE_SELECTOR` for `data-theme`). Native scrollbars and UA controls only follow a forced theme because of it.
- **JsonTree ids are RFC 6901 pointers** (with `~0`/`~1` escaping); chunk ranges use a `#start-end` suffix, which can never collide with a pointer. Empty string is a valid pointer (the root) — never truthiness-test an id.
- **Hover-revealed controls stay reachable:** fade only the visual part (`.checkbox-box { opacity: 0 }`) — never `visibility`, `display`, `inert` or `tabindex`. Reveal on `:hover`, `:focus-within` and a state attribute (`[data-selecting]`) rendered on the server. Under `(hover: none)` only the header select-all box is always shown (owner Q9: touch matches desktop; the header box is the touch entry point). Reserve the space so the reveal doesn't shift layout. happy-dom can't evaluate `:hover` — the visual assertions live in docs-shots.
- **Full-cell buttons in tables:** sort buttons and select checkboxes fill their cell and take over its padding; the cell is the hit area. They stay out of the `_base.css` 44px extension list (or get `inset: 0`), because rows and headers are contiguous on both axes.
- **JsonTree previews are budgeted:** `previewOf` stops at 60 characters, so it never stringifies a subtree. Previews are `aria-hidden`; the treeitem name comes from Tree's `itemLabel`.
- **Row-revealed actions key on the row, never on descendants:** `.tree-node:hover` matches every ancestor of the hovered row (each ancestor is a `.tree-node`), so tint/reveal selectors must be `.tree-main:hover` (+ `.tree-node:focus-visible > .tree-main` for the keyboard path). JsonTree's copy actions hang ABSOLUTE at the row's end over a `--bg-alt` backing (`.json-tree .tree-line { position: relative }`), reserving no width at rest. Keyboard copy rides Tree's `onRowKey(rowId, event)` hook (called after the interactive-descendant guard; return true to consume): `c` = copy value, Shift+C = copy path, with the same check-icon flash.
- **DataTable inactive sort arrows are ~1.6:1 by owner decision (2026-12-18).** `color-mix(in oklab, var(--fg-faint) 35%, transparent)` is decorative: sortability is the `<button>` + `aria-sort` + the active `--fg` arrow. Do not "fix" the arrows to 3:1 and do not add them to `documentedPairs`; the active arrow and label states keep their existing pairs.
- **Colour ramps and tints mix `in oklab`:** `color-mix(in oklch, …)` between a tone and a neutral of a different hue rotates the hue (success-green through teal). There is no `--primary` token; the brand hue is `--accent`, which is nearly neutral in light.
- **Time positioning goes through `time-axis.ts`** (public lowercase helpers, one export block in `src/index.tsx`; internal `time-axis-view.tsx` is `aria-hidden` and not exported). `spanPercent`/`axisPercent` round to 4 decimals and produce inline CSS vars rendered on the server; ticks come from `durationTicks` (default 5, on `niceTicks`) and `clockTicks`. A tick label must state its own position: `niceTicks` overshoots its domain, so a fixed-range axis keeps only the values inside it (`durationTicks` puts the range's start and end on the edges), and only a scale built from the ticks may use them all (MiniChart). Every formatter is arithmetic; `zoneOffsetMinutes` is the only `Intl` call (explicit `"en-US"` + `timeZone`, `hourCycle: "h23"`). A `clockTicks` tick on the range end at local 00:00 is labelled `24`, not `00`. Timeline and CalendarHeatmap deliberately don't use it. The plan's pseudo-signatures use camelCase params; the naming lint wins (`offset_minutes`, `time_zone`).
- **CalendarHeatmap (1.2.0):** rows are weekdays and cells are days (APG data grid), so `heatmap-model.ts` returns week columns that the component transposes. Cells outside `[start, end]` render as void `div`s, but they still carry `data-date` (the checks and tests locate cells by it). The default thresholds use the floor method, `sorted[floor(k·n/levels)]`, over the non-zero values: nearest-rank made level 1 unreachable. The roving tab stop starts on `end`, the last cell of the range, so a keyboard check has to press ArrowLeft first and then ArrowRight to see a move. Month labels sit on the week column containing the 1st. The dense 10px cells deliberately opt out of the `_base.css` 44px coarse-pointer extension (a 44px band would cover about 16 neighbours); the readout line is the feedback. The ramp is `--accent` mixed into `--bg-alt` in oklab, and the top level, `--accent` against `--bg`, is a documented 3:1 pair.

- **A reactive prop passed through a helper's object literal is evaluated once.** `props.x` read in `{ a: props.x }` handed to a test/render helper freezes at that moment; pass a getter (`get a() { return signal(); }`) or an accessor instead, or the test never sees the update.
- **OverlapFinder (1.3.0)** is display-only and its model (`overlap-model.ts`, not exported) is pure ms intervals plus resolved offsets in minutes; axis geometry stays in `time-axis.ts`. Two aria-hidden `TimeAxis` copies are swapped by a container query because `hide` can't express the narrow 3.5h rule. Ranges ending at local midnight read `24:00` in screen-reader text (the `clockTicks` "24" rule). `test/overlap-demo.test.ts` imports the docs fixture (`docs/src/components/demos/overlap-fixture.ts`) so the demo data stays under test.
- **DiffView's `.diff-surface` and `.diff-line-*` are shared classes** owned by `diff-view.css`. ImpactPreview (1.3.0) should reuse them rather than re-declare a tone.
- **Position overflow scrollers containing absolutely positioned `.sr-only` text.** Put `position: relative` on the scroller so it establishes the containing block. Otherwise those descendants can escape its clip and widen the page, as DiffView did at 390px.
- **Keep `th` and `td` as table cells.** `display: flex` on the cell breaks table layout. Wrap its content in an inner flex element instead, as in Waterfall's `.waterfall-rh-body`.

## OtpInput patterns (1.3.0)

- **One real input, drawn slots.** The `<input>` covers the box (`z-index: 2`, the slots container is `pointer-events: none`) with transparent text, caret and `::selection`, but `opacity: 1` — iOS won't paste into `opacity: 0`, and the input is never `display: none`/`visibility: hidden`. `@media (scripting: none)` shows the plain input instead.
- **The error edge is `--error-border` (~1.5:1) by owner decision Q6 (2026-12-19). Do not "fix" it to `--error-fg`/3:1 and do not add a contrast pair for it.** The error is `aria-invalid` + visible message text the consumer links with `aria-describedby` (or a `role="alert"` region); the digits are `--error-fg` (that pair IS documented). Every docs usage of `error` renders visible text. Input and NumberInput keep their `--error-fg` edge — the difference is deliberate.
- **Selection model:** the active slots come from a selection signal fed by `select`/`keyup`/`click`/`focus`/`input` handlers (never `selectionchange`; happy-dom doesn't fire it). A collapsed caret before the append position is rewritten to a 1-character selection (`caretSelection`), so ArrowLeft/ArrowRight/Home/End are handled in `keydown` (move by slot) — letting the browser collapse a rewritten selection leaves the caret stuck. A click maps to the slot under `clientX`; in happy-dom every rect is zero, so it falls back to the native selection.
- **Draft signal:** edits write `draft` and the committed value in the same flush, and an effect on the committed value clears the draft, so a parent that transforms or clears the code wins. A controlled parent that ignores an edit is detected right after the commit (`flush()` in the handler, then compare) and the input snaps back to the parent's value.
- Caption follows the 1.0 label rule (a `.field-caption` span + `aria-label`, never a `<label>`), not the plan's `<label for>`. `onFocus`/`onBlur` are plain `(event) => void` props; the other input handlers belong to the component and are omitted from the props type.

- **Paste is handled by the component**, because `maxlength` truncates "123 456" before it can be sanitised. A collapsed caret is rewritten to a 1-character selection so typing overwrites. In happy-dom, drive the selection with `selectionStart/End` plus a `select` event, never `selectionchange`.

## HoverCard and AlertDialog patterns (1.3.0)

- **`hover-panel.ts` is the one hover/focus/Escape core** for Tooltip and HoverCard. Tooltip's flags (`openDelay: 0`, `touch: "emulated-hover"`, `pointerFocusOpens: true`, not hoverable) are its frozen 1.0 behaviour; don't "fix" them, that would be a major change. HoverCard ignores emulated touch hover and pointer-caused focus, and opens instantly on keyboard focus.
- **HoverCard tap-twice (owner Q2, 2026-12-19).** The first finger tap opens the card and the second follows the link. The decision is per gesture, from `pointerType === "touch"` on a capture-phase wrapper `pointerdown`, never from `(hover: none)`/`(pointer: coarse)`, which misfire on touchscreen laptops. Only a `detail >= 1` click within 10px of that press, while the card is closed, is swallowed (`preventDefault` + `stopPropagation`). Keyboard, AT (`detail === 0`), mouse and pen clicks, and any click while the card is open are never intercepted, so the link stays reachable. Dismiss on an outside `pointerdown`, Escape or a second tap, never on blur. The trigger never gets `aria-expanded`/`aria-haspopup`. Swallowing the click is safe only because every outside-dismiss listener in the library is `pointerdown`; keep it that way.
- **HoverCard content is a description** (`role="tooltip"` + `aria-describedby`), so it must be non-interactive. Anything clickable is a Popover.
- **SettingTrace's `layers` is a tuple whose first entry is set**, so an effective value exists at compile time. Statuses are derived: the last set layer is the source.
- **AlertDialog hooks:** `retryFocus` swaps only the target of the failed-attempt refocus; the `onFlush` wait-until-enabled loop is kept. Enter in a body text input confirms only when `children` is passed, and goes through `handleConfirm`'s guards (pending, `confirmDisabled`).
- **The "Confirm with a code" recipe** (Modal Patterns, `ConfirmWithCodeDemo.tsx`) injects its verifier (`createFakeVerifier(accepted, schedule)`), never a `fetch`. The OtpInput's `aria-describedby` points at the id the demo's `errorMessage` renders, so it is set only while `failed()`. `retryFocus` calls `select()` before returning the field, so the wrong code is retyped in place. Its docs-shots check is `confirm-with-code`.
- **docs-shots `page.evaluate` callbacks can't close over module constants:** they run in the browser. Pass selectors in as the argument (`CODE_SCOPE`).

## CommentThread patterns (1.4.0)

- **Key live lists by id** (`<For keyed={(x) => x.id}>`) when a row holds focus or input. Default keying rebuilds the row when an immutable update replaces its object. Keyed callbacks receive accessors, so read them only inside JSX.
- **A keyed row that moves still loses focus:** reordering re-inserts the node and the browser blurs it. CommentThread reads `document.activeElement` in a `createEffect` compute (which runs before rows move) and refocuses in its apply (after) when focus fell to `body`.
- **Without JavaScript** (`@media (scripting: none)`) every reply shows, collapsed branches included, and a narrow thread indents like a wide one, with no narrow sections (`comment-thread-nojs` check, `javaScript: false`).
- **`.tree-guide-*` are shared classes** owned by `tree.css`. A consumer sets `--tree-indent` and `--tree-elbow` on its own row.
- **Phone depth is a container query over full server markup**, never measurement. Sections start every third level when narrow and every ninth when wide.
- **"Replying to" is required on every reply in a continued section**, and on the reply after it. Without it, replies are credited to the wrong person. The lines around the section and the second "Back to thread" are owner decision Q1 A (2026-12-26).
- **The entry tint stays inside the component's box:** 8px past the text on each side, no negative margins. A page that wants its heading in line with the comment text insets the heading.
- **No avatar, by owner decision (2:C, 2026-12-26).** Don't add one as a fix.
- **A size-contained root has no content width.** `container-type: inline-size` collapses to zero in a flex row, `width: fit-content` or a centred column. It is documented, not patched (`comment-thread-shrink` check).
- **Async forms:** keep status in a signal written by settle handlers so the field's node survives. Park focus on the field before disabling Send, and guard doubles with a plain `Set`.
- **`onFlush` can't be called from `onCleanup`;** use `onSettled`.
- **`fireEvent` flushes between clicks**, so a double-click guard is only tested with two native `.click()` calls.
- **`DropdownItem` spreads rest after its class**, so a passed `class` replaces `dropdown-item`. Use a data attribute.
- **Modal stack:** every open Modal has its own `document` keydown listener, and only the last entry of `openModals` in `modal.tsx` (a plain array in open order) acts on it. A Modal closed from underneath moves no focus and hands its opener to the one above.

## CommentThread collapse and CommandPalette patterns (1.4.2)

- **A part hidden with `hidden` needs its own `[hidden] { display: none }` rule** when a class rule (or `.btn`) sets `display`, which beats the attribute.
- **Rescuing focus from something about to hide:** read `document.activeElement` in the `createEffect` compute, before the DOM changes, and move it in the apply.
- **An icon button in a baseline flex row** takes its baseline from its text; take the icon out of the group with `align-self: center`.
- **Tap growth beside the thread's edge is capped** at `--space-ms`, the entry's padding: a transparent `::after` past the edge still scrolls the page sideways.
- **IDREF lists get their own generated ids** (`createUniqueId()`), never ids built from command ids, which may contain spaces.
- **CommandPalette scrolling:** only arrow keys and a highlight reset scroll the list (`revealRow`, never `scrollIntoView`, which scrolls the page). Pointer highlighting never scrolls. The reset effect and the highlight share `resetKeys`.
- **Known gap:** JSX in `commands` (a `shortcut`) misses hydration when the palette is already open on the server-rendered page, as in 1.4.0.
- **A `[data-anchor-hidden]` panel is hidden with `opacity: 0` and `pointer-events: none`,** not `visibility`, which drops focus to `<body>`.

## Scripts

```bash
bun install               # install dependencies (docs/ needs its own: cd docs && bun install)
bun run gate              # full verification, fail-fast: install → fmt:check → lint-config drift → lint:sh → lint
                          #   → typecheck → check:docs → test:ssr → test:hydration → test → build → kit fixtures
                          #   → docs install → typecheck:docs → docs sample check → docs build (link check)
bun run typecheck         # tsc --noEmit (src) + tsc -p test + tsc -p scripts
bun run typecheck:docs    # astro check in docs/ (demos, .astro files); in the gate
bun run test              # bun test (DOM harness, diagnostics gate, contrast test, catalog drift)
bun run test:ssr          # server-render every exported component (generate: "ssr", dev: false)
bun run test:hydration    # server-render then hydrate every case in happy-dom (both dev: true)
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
- **There is no `ship` script.** The flow is push → `~/.config/opencode/tools/ci signoff` → `~/.config/opencode/tools/ship <pr#>`; sign off again after every push. To release, add `--release v<version>` (e.g. `--release v1.0.0`): merge → GitHub release → wait for the publish. Bump `package.json` `version` and add a `CHANGELOG.md` section in the PR.
- **Release / stability:** the 1.x semver policy lives in the README's Stability section. Patch = fixes, polish, refactors and small additive releases (a single new component or prop); minor = releases adding several components, or any new union member (owner decision, 2026-12-30). `v0.*` release tags publish under `v0-latest` from the `v0` branch, fixes only, until the sunset date in the README (2027-03-17).

### Adding a component

1. `src/components/<name>.tsx` + `<name>.test.tsx` + `src/styles/components/<name>.css`.
2. Export it (and its types) from `src/index.tsx`.
3. Add a case to `test/ssr-cases.tsx` — `test:ssr` fails for an exported component without one.
4. Add `docs/src/content/docs/components/<name>.mdx` (frontmatter `description:` feeds llms.txt and README), a demo in `docs/src/components/demos/`, and a `docs/src/data/components.ts` entry (the PropsTable reads it).
5. `bun run build:llm`, then `bun run gate`.

## Tests

```bash
bun test                                   # everything (also `bun run test`); the gate runs it
bun test src/components/badge.test.tsx     # one file
```

Tests live next to their subject (`src/components/<name>.test.tsx`, `src/styles/tokens.test.ts`). The harness is `bunfig.toml`'s `[test] preload = ["./test/setup.ts"]`, which does four things — all needed, none optional:

1. **DOM**: `@happy-dom/global-registrator` registers window/document globals. happy-dom's `textContent = 0` writes `""` (falsy values skip the child), so the preload patches the `Element.prototype.textContent` setter — every dynamic `{0}`-initial text child renders `0`.
2. **Solid's dev browser builds**: bun resolves with the `node` condition, which serves the SSR builds. The preload's bun `plugin()` redirects every bare import of `solid-js` (`dist/server.js` → `dist/solid.dev.js`), `@solidjs/web` (→ `dist/web.dev.js`) and `@solidjs/signals` (`dist/prod/index.js` → `dist/dev.js`) — every importer (components, tests, `@solidjs/testing-library`, the packages' own internal imports) ends up on ONE browser dev copy each, asserted at boot (`solid.DEV`, `signals.DEV`, `!web.isServer`, single instances). `--conditions=browser` works on the CLI but NOT from `bunfig.toml`, hence the redirect.
3. **JSX**: `.tsx` under `src/` and `test/` compiles through `scripts/solid-compile.ts` (`@solidjs/babel-plugin` + `@babel/preset-typescript`, `generate: "dom"`, `dev: true`) — bun's built-in TSX transform emits React-style calls, so it must never see these files. `type JSX` comes from `@solidjs/web`; solid-js no longer exports the JSX namespace.
4. **Diagnostics gate**: Solid's dev builds report structured findings (`STRICT_READ_UNTRACKED`, `REACTIVE_WRITE_IN_OWNED_SCOPE`, `UNCOMMITTED_INPUT_OVERWRITTEN`, …) on `OBSERVE.diagnostics`; `setup.ts` fails every test with a finding whose code isn't allowlisted via `allowDiagnostic(code)` — the allowlist starts empty, so any new diagnostic is a failure. Repair guidance lives in `node_modules/solid-js/skills/reactivity-diagnostics/SKILL.md`. Fix the cause, never suppress; `untrack()` is a person's decision, not a warning-silencer.

Component tests import the facade, never `@solidjs/testing-library` directly: `import { render, cleanup, fireEvent, screen, within, waitFor, createRoot, allowDiagnostic } from "../../test/solid"`. `render()` flushes after mount and `fireEvent.*` flushes after every dispatch. Solid 2 timing rules every test must respect (documented on `test/solid.ts`): reads lag writes (`setX(v)` then `x()` is the old value until `flush()`); a write that nets to the committed value within one frame does NOT re-run effects (toggle → flush → assert → untoggle → flush); owner-less primitives in test bodies go inside `createRoot` with `{ ownedWrite: true }` signals; `flush()` drains until no scheduled work remains, but `queueMicrotask` work from a component lands later — `await waitFor(...)` for that.

**SSR and hydration are separate bun scripts**, not bun test files (the preload pins dev browser builds; the runners need the server side). Both compile through `solid-compile.ts` and take scoped flags — `--entry <barrel> --cases <file> --only <Name,Name>` — used mid-port to run against a unit's `spike/units/<u>/` barrel; with no flags they default to `src/index.tsx` + `test/*-cases.tsx`:

- `bun run test:ssr` (`test/ssr.ts`): compiles with `generate: "ssr", hydratable: true, dev: false` and server-renders one case per export from `test/ssr-cases.tsx`. Fails on a throw, a missing case, an empty render (unless the component is in `EMPTY_OK`), or a case key that isn't an export. Solid 2 needs no state reset between cases: `renderToString` installs a fresh root owner and hydration keys are owner-scoped.
- `bun run test:hydration` (`test/hydration.ts`): server-renders every case in a child process (`--render`, `dev: true`) and hydrates that markup in happy-dom with the browser dev builds. Both sides MUST compile with the same `dev` flag — an asymmetric pair breaks keys for any rendered `<Show>`. Each case gets a FRESH `globalThis._$HY` payload (`{ events, completed, r }`) — `hydrate()` rebuilds the registry from the markup's `_hk` attributes and a spent `done` flag would silently fall back to a client render; there is no `solid-js/internal` reset hook (checked 2.0.5). Fails on a hydration throw, a console-reported hydration problem, DOM changes while hydrating (tag sequence before vs after), or a `checks` entry in the case file — checks run twice, on the parsed server markup (first paint) and the hydrated DOM.

Harness gotchas:

- **`bunfig.toml`'s `[test] timeout` key is silently ignored** — Bun's bunfig parser never reads it (oven-sh/bun#7789; re-verified independently several times), so a test that "dies at ~5s while bunfig says 20000" hit Bun's built-in 5000ms per-test default, not the config value. The per-test timeout is passed as `--timeout 20000` on EVERY `bun test` call site instead (package.json `test`, scripts/test-files.sh, scripts/gate.sh). Distinguish failure modes: bun's timeout reports at 5s; a `waitFor` that never becomes true rejects at ~1s with "Timed out in waitFor" (`asyncUtilTimeout: 1000` in @testing-library/dom, unconfigured by @solidjs/testing-library — it re-exports `waitFor` untouched).
- **Async tests must not depend on real timers or macrotask delivery.** Components inject scheduling (Combobox async modes take `schedule`, defaulting to setTimeout; `useAsyncOptions`' config takes it directly) and tests drive it manually: `manualQueue()` + `runAll()` for debounce commits, and a microtask `drain()` (`await Promise.resolve(); flush();` ×2) after every `fake.settle(...)`. After those, every `waitFor` condition is already true at its first synchronous check, so test progress never waits for happy-dom MutationObserver/interval delivery — which is what stalled the async Combobox tests on loaded CI runners while passing locally. Write new async tests the same way.
- **Portalled content** (Modal, Toaster, Popover panels) renders outside `rendered.container` — query it via `within(rendered.baseElement)` (or `document.body`).
- **`--focus-ring` is two box-shadows** (`0 0 0 2px var(--bg), 0 0 0 4px var(--focus)`); it is clipped by `overflow: hidden` parents. For an inset focus (table cells, list rows) use `outline: 2px solid var(--focus); outline-offset: -2px` instead.
- **Polymorphic href/button components** (e.g. `Tab`) render through `<Dynamic component={href ? "a" : "button"}>` with props typed `Omit<JSX.HTMLAttributes<HTMLElement>, "ref">` — a `ref` typed for one element doesn't fit both.
- **ssr-cases keys must be exported component names.** `ssr.ts` fails both on a missing case for any exported PascalCase function (so a second component in one module — AccordionItem beside Accordion — needs its own case) and on a case key that isn't an export; variant keys like `"Tree (renderBody)"` belong in hydration-cases only.
- **JSX-prop slots that render conditionally MUST go through `slot()`** (`src/components/slot.ts`): `const t = slot(() => props.trailing); <Show when={t.filled()}>{t()}</Show>`. Reading `props.x` in both `when` and the body compiles fine and only fails as a hydration-key mismatch (Combobox `trailing`, 0.5.0). Every component with such a slot needs a hydration case that fills it.
- **`slot()` resolves JSX under its creation owner.** A slot that must see a context provider (ContextMenu's `menu` under `MenuContext.Provider`) has to be created inside an inner component rendered beneath the provider. Inside it, write `when={open()}`, never `when={open}`: an accessor is a truthy function, so the `Show` would always render.
- **JSX built before its condition breaks hydration.** `const table = <table />` in a component body claims a hydration key even when a `<Show>` never renders it: the client logs "Hydration key miss" (empty Waterfall and DataTable). Make it a function, `const table = () => …`, and call it where it renders. The `empty …` hydration cases render each component empty with a sibling after it; add one for a new component.
- **WebKit needs `focusVisible: true` on a scripted focus after a prevented keydown,** or no ring shows once the user has clicked. Move focus for a key with `focusByKey` (`src/components/focus.ts`); never use it for pointer-caused moves.
- **A server-only child expression must not allocate a hydration id the client lacks.** Textarea's server branch once rendered `{props.value}` as a child; the server allocated an owner id for it that the client's childless `<textarea>` never does, so every LATER sibling's key drifted and Solid recreated its markup detached (the value vanished in a real browser, no error unless the page had enough siblings). It shows only with several components before it in one island, so a single-component case passes: `test/hydration-cases.tsx` "Textarea after Selects" is the regression (it fails with "Hydration key miss"). Bind such text as `textContent` instead.
- **Collapsible/Accordion closed items render no children on the server** (`<Show when={isOpen()}>` inside the always-rendered `.collapsible-content`). Hydration checks can only assert the open item's content and the trigger label — a closed item's text is absent from the markup by design.
- **Discriminated-union JSX props don't reject another member's keys.** With `Props = A | B`, an object literal that matches A passes excess-property checking if the extra key exists in ANY member — so `onCommit` compiled fine on a select-only `Combobox`. Enforce mode-exclusive handlers with `onCommit?: never` on the other member (the key then exists everywhere, but every member's value check fails). The resulting union-mismatch error is reported at the JSX opening-tag line, so a `@ts-expect-error` proving the mismatch goes above `<Comp`, not above the attribute.
- **zsh**: pass file lists as arrays (`files=(a.tsx b.tsx); bun run lint:files "${files[@]}"`) — an unquoted `$files` string is not word-split in zsh.
- **testing-library role queries exclude `[hidden]` subtrees** (collapsed NavGroup bodies) — query collapsed content via `[data-*]` attributes instead.
- **Nested `role="group"` inside a treeitem (Tree #38) changes accessible-name computation** — a parent treeitem's name now includes its descendants' labels, so `getByRole("treeitem", { name })` is ambiguous; query rows by `[data-tree-id]` (`container.querySelector`) in tests.
- **`createUniqueId()` returns dash-containing ids like `cl-3`** — derive id bases from a rendered attribute in tests instead of parsing the id.
- **Solid `<For>` children run once per kept item** — pass row lists as accessors (`each={rows()}` where `rows` is a memo), never captured arrays; a new array object re-keys every row and rebuilds it (the 0.4.0 palette bug).
- **happy-dom fires no `change` when a disabled native input is clicked** — so "disabled option is skipped" can be asserted behaviourally (click, expect no `onChange`), not just via the attribute.
- **Solid's DOM-build `ref` runs before the element's children are inserted.** A ref callback that needs the children (e.g. Toolbar's initial roving tabindex) re-applies once via `onSettled`, and tests `await waitFor(...)` (or `flush()`) before asserting — `queueMicrotask` was the 0.5.0 workaround, `onSettled` replaces it.
- **happy-dom 21 throws on `matches(":popover-open")`.** Tests that exercise `anchorPanel`'s top-layer path patch `showPopover` on the instance and detach the panel before teardown, so the `isConnected` guard short-circuits. With no layout there are no `ResizeObserver` callbacks: trigger re-placement with `window.dispatchEvent(new Event("scroll"))`. `window.innerWidth`/`innerHeight` are settable.
- **`functional/*` lint bans `try`/`catch`/`finally` and `throw` everywhere, including tests and scripts** (`functional/no-try-statements`, `no-throw-statements`). Handle a rejected promise with a two-argument `.then(onFulfilled, onRejected)`. Put patch-and-restore tests last in the file, with ordered inline cleanup.
- **happy-dom's `focus()` fires no bubbling `focusin`.** Focus logic that relies on `focusin` also needs a capture-phase `focus` listener on the wrapper; real browsers fire both.
- **Pointer handlers that call `setPointerCapture`** need the type `(event: PointerEvent & { currentTarget: HTMLElement })`. Otherwise `currentTarget` is `EventTarget` and typed lint flags `no-unsafe-call`.
- **Read range/number inputs with `Number(input.value)`**, not `valueAsNumber` (unreliable in happy-dom). A `let` captured from a callback narrows to its initial `null` under TS control-flow analysis — push into an array instead.
- **Typed input assertions:** `getByRole` returns `HTMLElement`, and casting to `HTMLInputElement` trips the typed lint layer — use `container.querySelector<HTMLInputElement>(…)` to read `.checked`/`.value`.
- **Never pretty-print DOM nodes in test assertions** — `expect(el).toBeNull()` dumps the whole owner graph on failure. Compare booleans and ids instead (`el === null`, `el.id === "…"`).

- **Hydration checks and DataTable columns:** a column whose `header` is JSX renders `data-label=""` (`labelOf` only falls back to a string header), so don't key checks on `data-label` for those columns.
- **Solid writes `tabindex` updates through the property, not the attribute.** After an interaction, assert `.tabIndex` on the element; `getAttribute("tabindex")` keeps the creation-time value and goes stale.
- **`createMemo` takes `(compute, options?)` in Solid 2,** with no initial value argument. `{ equals }` gates on structural equality (`ApiTable`'s rows); a plain closure `let` that returns the previous object does the same (the virtual window).
- **Virtual rows must render at EXACTLY `rowHeight`:** the windowing/spacer maths assume it, so `.data-table-scroll tbody tr[data-row-index]` and its `td`s take `height: var(--data-table-row-height)` with `box-sizing: border-box` (the 1px `border-bottom` is inside it); otherwise long tables drift ~1px per row. `data-table-virtual-sticky` asserts height 36±0.5 and the row under the header after `scrollTop = 4000`.
- **Never `preventDefault` a controlled checkbox click** (DataTable row/select-all): the browser restores the pre-click `checked` after the handler, so a selected row showed an empty box while happy-dom tests passed. Let the click through and hand the pre-click value back (`restoreChecked`); the bound `checked` then applies the committed answer. The shots check asserts every row's native `checked` equals its selected class. Virtual scrollers also need `overflow-anchor: none` (Chrome's scroll anchoring shifted `scrollTop` by ~3 rows on a window swap).
- **Windowed lists: the scroller's `height` is its CLIENT height** (LogViewer's viewport is `box-sizing: content-box`), otherwise the 1px borders put the native bottom 2px under the written `maxScrollTop`. Check follow-to-bottom against `scrollHeight - clientHeight` (±1) AND the last line's rect inside the viewport.
- **`reset.css`'s reduced-motion rule gives EVERY element a 0.01ms transition** (default `transition-property` is `all`), so a spacer whose padding/height changes keeps its OLD computed size for a frame; a same-flush `scrollTop` write then clamps to the stale `scrollHeight` (follow stopped working only under `prefers-reduced-motion`). Spacers set `transition-property: none` (`.log-viewer-lines`, `.data-table-spacer td`). docs-shots runs with `reducedMotion: "reduce"`, which is how it surfaced.
- **Tree ids can be the empty string** (JsonTree's root is the RFC 6901 pointer `""`): never truthiness-test an id (`if (!id)` swallowed every key on the root row); compare to `undefined`. `.tree-node:focus-visible` also resets `outline`, or reset.css's global ring wraps the whole subtree.
- **Docs frontmatter `description:` must not contain `: ` or quotes** (YAML) and mdx prose must not contain a bare `{n}` (parsed as a JS expression).
- **Elements captured before an interaction can be dead by the assertion.** A virtual window shift re-keys every `<For>` row (new entry objects), so re-query (`container.querySelectorAll`) after the interaction instead of reusing the captured array.
- **A keyboard focus move that shifts a virtual window writes the DOM `scrollTop` in the keydown handler** (`moveFocus` in data-table.tsx: signal for the window, `flush()`, then `scroll_ref.scrollTop = target`, then focus). The signal otherwise flows only from `onScroll`/`onSettled` — this is the one sanctioned handler write, because relying on the async scroll event would race the focus in real browsers.
- **happy-dom serializes client-set inline styles with spaces** (`style="height: 60px; --var: 20px"`), while SSR writes `height:60px`. Assert style substrings without the `name:` prefix (`.toContain("60px")`), or normalize.
- **`render()` takes a callback** — `render(() => <Comp/>)`, never `render(<Comp/>)`; helpers that build JSX should be called inside the arrow.

Writing a component test: `import { render, cleanup, fireEvent } from "../../test/solid"`, `afterEach(cleanup)`, `const screen = render(() => <Comp ... />)` then `screen.getByRole(...)` — don't destructure query methods off the render result (`@typescript-eslint/unbound-method`). No mocks (`no-test-mocks` is error-tier): inject fakes through props. Verified on bun 1.4.4 and 1.3.13 (the workflows' pin).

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

- **The home page** (`docs/src/content/docs/index.mdx`) is built from the landing blocks. Live components on it need `line-height: 1.75` around them, as `.demo-container` has, and `scripts/site-content/ui.json` must account for any old text or link a change drops.
- `docs/` is a separate Astro/Starlight project with its own `bun install`. It resolves `@f0rbit/ui` through the `file:..` dependency, a COPY made at install time — `docs:sync` refreshes it before every docs run (never alias it to `../src`; see Scripts). Styles come from `../dist/*.css`, so `docs:build` runs `bun run build` first.
- Every Button in docs/demos must pass `variant` (it's required); destructive = `variant="secondary" tone="error"`; a raw primary is `class="btn btn-primary"`.
- Light/dark: demos render inside `DemoContainer` and follow the site's theme toggle (`data-theme`).
- `.demo-container` sets `line-height: 1.75`: components inherit line height, and the kit's article text is tighter. A new wrapper for live components needs the same.
- Demos for controlled components must wire every close path (`onCancel`/`onClose`/`onConfirm`) back into their `open` signal. Demos are typechecked by `typecheck:docs` but not run by `gate`, so a demo that never closes only surfaces in docs-shots.
- docs-shots conventions: call `settle(page)` (two frames + 250ms) before reading computed style or hit-testing after any interaction — `reducedMotion` shortens transitions, it doesn't remove them. Corner hit probes are 3px inset (a 1px inset falls outside a 4px border-radius and doesn't hit-test even on fine pointers). `noSteal` skips disabled and `pointer-events: none` controls, and tolerates the later sibling of a stacked Checkbox/Toggle pair (D5 rule 4; e.g. a `.stack-sm` column, whose gap is below the spacing rule). Locate demos by id hooks, never `nth` locators. `--only <name>` selects pages, interaction shots AND checks by name (0.5.0), and `--keep-going` runs every selected check and reports all failures at the end instead of stopping at the first crashed one (measure failures were always collected; `--keep-going` is about a Playwright timeout inside `prepare`/`measure`, reported as `crashed:`). `Check` supports `touch`, `compareFine` and `prepare`. A check's `measure` takes a second `capture(state, selector)` argument that saves a mid-state element shot as `check-<name>__<state>__<theme>.png` — declare the param in the arrow function or the shot is silently dropped; the fine-pointer `compareFine` run gets a noop capture.

### Docs on Astro 7 (phase 3 findings)

- **`typecheck:docs` does NOT refresh the copy, and it typechecks demos against it.** After a new export is added to `src/index.tsx` and used by a demo, `typecheck:docs` run by itself reports `TS2305 … has no exported member` until `bun run build && bun run docs:sync` (an install step) has run — the failure is stale-copy noise, not a demo error. `gate` builds and refreshes the copy first.
- **`docs/` is outside every root lint and format config.** Its checks are `typecheck:docs` (in the gate), `docs:build` and `docs:shots`. Docs coders self-check with `bun run typecheck:docs`, not lint or format.
- **Astro 7 settings pinned on purpose** (by the `docsKit` plugin): `compressHTML: true` (Astro 7's default `"jsx"` changes whitespace) and `scopedStyleStrategy: "where"` (Starlight 0.43 stopped forcing it; the `"attribute"` default would raise specificity above the library CSS).
- **ThemeSelect override** (in `src/starlight/`): `StarlightThemeProvider.updatePickers()` was removed in Starlight 0.43. The override writes `document.documentElement.dataset.theme` and `localStorage["starlight-theme"]` directly.
- **Docs samples** (`bun scripts/check-docs-samples.ts`, in the gate) type checks `ts`/`tsx` blocks against `src/`. Use `nocheck` only for fragments that can't compile. Its `paths` point `@astrojs/starlight/types` at the `docs/` install, because Starlight's types only match their own copy.
- **Mobile menu:** Starlight 0.42 removed the `starlight-menu-button` element. The mobile toggle is now `.sl-menu-button`, and its open state is `sl-sidebar-pane:popover-open`.
- **Demo exports:** every component `.mdx` imports its demo by name. Demos keep a named export (plus `export default` if Astro 7 islands need one). Never ship a default export alone, or every mdx import breaks.
- **No module-scope JSX.** A component or element built at module level throws `getNextContextId cannot be used under non-hydrating context` during SSR. Build it inside the component. CommandPaletteDemo and TimelineDemo both hit this.
- **Never share module-level JSX between mounts.** In Solid's browser build a module-scope `JSX.Element` constant is ONE DOM node, and each new mount takes it from the previous one (a settled `toastPromise` lost its icon to a later same-tone toast; Banner had the same latent bug). Use factories (`() => <path/>`) and call one per render. Sweep `src` for module-scope JSX constants, records and arrays when adding icon maps.
- **Server-only child expressions shift hydration ids.** Textarea rendered `{props.value}` as a child on the server only, giving the server an extra hydration id so every later sibling was off by one; it binds `textContent` on the server instead. This only shows with several components before the Textarea, so repro cases need real sibling structure.
- **The spike's `@f0rbit/ui` is a copy.** Rebuild and reinstall `spike/astro` before every before/after comparison.
- **Behaviour that only shows in a real browser needs docs-shots.** happy-dom hydration missed the useAnchoredPanel `align` timing and the Textarea value hydration. Run the affected checks after every overlay or form change.
- **`test:hydration --only` splits on commas,** so a hydration case key can never contain a comma.
- **Astro islands need a DEFAULT export** (`export default function …`); a named export alone fails the build with `MISSING_EXPORT`. Keep element ids unique per page (a `<section id>` that shared a `<select>`'s id made `getElementById` read the section). Tabs across islands is the pattern documented in `src/components/tabs.tsx`: each part carries `client:load` and Tabs' DOM discovery is the only writer.
- **Combobox keeps focus on the input for every press inside the panel.** The listbox div calls `preventDefault` on mousedown (covers the default Retry and custom `errorState`/`loadingState` content) and blur ignores a `relatedTarget` inside the open panel. Per-row mousedown handlers are redundant; don't add them back. A control OUTSIDE the panel (e.g. a "slow search" Toggle) still blur-closes it.
- **docs-shots gotchas for the async/label demos:** Toast promise `<li>`s have no id, so the "same element" check captures the `.toast` ElementHandle while loading and re-reads `getAttribute("class")` after settle (a replaced node can never pass). Toggle's `<input role=switch>` is 0×0 — click the wrapping `label.toggle`. Promise buttons are named "deploy (settles)"/"deploy (fails)" to avoid colliding with the toast page's exact `success` button. `page.evaluate` callbacks returning object literals are `any` under typed lint unless they are named top-level helpers with an explicit return type (`scanGutter`/`treeSiblingScan`).
- **Demos are consumer JSX — they were already Solid 2-clean.** Only CommandPaletteDemo needed `onMount` → `onSettled`.

## CI

No GitHub job tests a PR or `main`. `main` requires a PR and the one check `signoff`; `ci signoff` runs `bun run gate` on the Mac and posts it. Policy is `.github/ci.json`; there is no nightly, so nothing tests on Linux. The gate needs a local `shellcheck`.

GitHub only deploys and publishes: `docs.yml` (pages, on pushes to `main`) and `publish.yml` (npm, on a published release; typechecks and builds, no tests). Both pin Bun `1.3.13` (1.3.14 segfaults — known issue tracked across the f0rbit repos). Don't rename `publish.yml` or change its permissions: npm trusted publishing is tied to them.

## Solid 2 port notes (phase 0 + phase 1 findings)

- **`class` prop is `ClassValue` in 2.0** (`string | number | boolean | Record<string, boolean | undefined> | ClassValue[]` — `@solidjs/web/types/jsx.d.ts:924`). Template-literal `classes()` builders (`\`toolbar ${x} ${props.class ?? ""}\``) and `.filter(Boolean).join(" ")`fail`restrict-template-expressions`/`no-base-to-string`. The D2 "string builders stay" carve-out does not survive this type widening — convert builders to the array form instead: `class={["toolbar", { "toolbar-vertical": vertical() }, props.class]}`. Applied to toolbar.tsx + tabs.tsx; expect the same fix in every other component. Any internal prop that forwards `props.class`on must be typed`JSX.ClassValue`, not `string`.
- **`type JSX` comes from `@solidjs/web`** — solid-js no longer exports a JSX namespace. Primitives (`omit`, `onSettled`, `untrack`, `flush`) stay on `solid-js`.
- **`dynamic()` unions work**: `const Tag = dynamic<"button" | "a">(() => …)` with a mixed-attr spread (`type`/`href`/`disabled`) typechecks — the union's excess-property relaxation covers attrs present in either member.
- **`onSettled`** returns `void | (() => void)` and runs after children are attached — it replaces the Toolbar/NavList `queueMicrotask` re-apply hacks verbatim (no timing workaround needed).
- **SVG prop types:** `JSX.SvgSVGAttributes<T>` (element-specific, includes `PresentationSVGAttributes` like `fill`) still exists in `@solidjs/web` and is the right type for props forwarded to a root `<svg>`. The bare `JSX.SVGAttributes<T>` is "global `SVGElement` interface keys only" and LACKS `fill`/`stroke` — a mechanical rename of `SvgSVGAttributes` → `SVGAttributes` breaks any component whose consumers override `fill` (icon.tsx's `IconBookmark`).
- **`style` may be `false`** (`JSX.CSSProperties | string | false`): helpers that merge a tone into `props.style` must handle the `false` member (`button.tsx`'s `toneStyle`).
- **`runWithOwner` returns `T`**, not `T | undefined` — drop the `?? …` / `!` guards that 1.x forced.
- **Boolean ARIA goes through `ariaBool` from `src/components/aria.ts`, not `@solidjs/web`**: `false` would _remove_ an attribute in 2.0, and `@solidjs/web` types ARIA booleans as `"true" | "false"` (Popover's trigger `aria-expanded` prop type is now exactly that). Omit-when-false stays `x ? "true" : undefined`.
- **Default-less contexts become nullable contexts** (`createContext<T | null>(null)`): a default-less context throws on read without a Provider (Tab outside Tabs under Astro islands, ModalHeader outside Modal). Providers are `<Ctx value={…}>`, not `<Ctx.Provider>`.
- **`REACTIVE_WRITE_IN_OWNED_SCOPE`:** a child writing parent state during render moves into `onSettled` (Tab registering with Tabs). A test's `createRoot` that writes signals needs `createSignal(v, { ownedWrite: true })`.
- **"Move the write into `onSettled`" only applies to signal and store writes.** Plain closure counters (Stepper's `registerStep`) stay in render order.
- **`onSettled` in an event handler replaces `queueMicrotask`.** The callback must not return a value (see the bullet below), so use a block body rather than an arrow shorthand. `flush()` inside an event handler (`setFocus(t); flush(); el.focus()`) commits the writes synchronously — it replaced Calendar's `queueMicrotask`.
- **`<dialog>` forbids `tabindex` in JSX** — set `dialog.tabIndex = -1` as a DOM property (Modal).
- **An `onSettled` callback must not return a setter's value** (it is read as the cleanup function): wrap the write in braces.
- **Tests need `flush()` between state toggles.** Writes batch per frame, so a close + reopen in one flush nets to the committed value and the effect never re-runs. `onSettled`/effect applies are scheduled: flush after mount (`test/solid.ts`'s `render`/`fireEvent` already do; raw `createRoot` tests call `flush()`).
- **`slot()` needs an up-front `createRoot(() => getOwner())` scope**, not the caller's owner, so the resolved slot survives the reactive scope that first read it (see `slot.ts`).
- **`<For>` row callbacks are an owner, not a tracking scope.** Reads at the top of the callback — or in helpers it calls (e.g. Calendar's `cell()`) — are `STRICT_READ_UNTRACKED`. Move them into the tracked JSX attribute expressions (class array/object entries, aria ternaries). The index accessor counts as a read at the top too: pass the accessor along without calling it, and call it inside JSX (Tree's guides). Typecheck and lint don't catch this; only the diagnostics gate does. The same holds for a `<Show>` callback (`{(shown) => …}`): reading `shown()` (or any signal) at its top is `STRICT_READ_UNTRACKED`, so read inside the JSX it returns, or capture the plain value before the `Show`.
- **Context lines in a unified-patch fixture must start with a space.** `parseUnifiedDiff` skips an empty line, so a context line whose leading space was stripped (an editor, a template literal) silently drops out and shifts every later line number. Build fixtures with `["@@ …", " keep", "-old", "+new"].join("\n")`.
- **Two-argument effects:** the apply function and any helper it calls must not read reactive values — pass the computed value in as a parameter instead: `createEffect(() => current(), (v) => retab(v))`. Reads inside `onSettled` callbacks are fine.
- **Effect computes also run during SSR**, where `Element`/`HTMLElement` are undefined. Guard `instanceof` in computes: `typeof Element === "function" && node instanceof Element`.
- **Signal reads lag writes for imperative module-signal APIs too.** `confirmDialog`/`toast` must not re-read their own signal for queue decisions — keep a plain mirror (`current_confirm`). In tests, `flush()` after the imperative call before touching the rendered region, and `flush()` after awaiting the returned promise before asserting DOM removal. Events dispatched without `fireEvent` (raw `dispatchEvent`) need an explicit `flush()` before DOM assertions.
- **Non-keyed `<Show>`:** `<Show when={x()}>{(item) => …}</Show>` runs its children once per truthiness flip (the condition memo uses `equals: (a, b) => !a === !b`). A changed truthy value updates only through reactive reads inside.
- **Writable deriveds** (`createSignal(() => fn)`) keep deriving after a manual write: the value re-derives on the next source change. Calendar's `view` and the CommandPalette resets rely on this.
- **`dynamic()` with an indexed tag source** needs a fallback (`headingTags[level ?? 2]`), because the memo can evaluate before mount.
- **Enumerated pseudo-boolean attributes** (`spellcheck`, `draggable`, `contenteditable`) take string values: `spellcheck="false"`, not `{false}`.
- **`value`/`checked` on `<input>`/`<select>`/`<textarea>` compile to property bindings without a `prop:` prefix.** `prop:` is only needed for properties outside that table (`indeterminate`). SSR renders `checked={true}` as a bare attribute.
- **Free-typed fields need a draft signal** (NumberInput). Without one, re-deriving the field's value while the user is typing trips `UNCOMMITTED_INPUT_OVERWRITTEN`.
- **NodeList indexing:** spread it (`[...el.querySelectorAll(…)]`) before `.at()`. `NodeList.at` trips `no-unsafe-call`.
- **Top-level `props.x` reads ARE diagnosed when the prop is dynamic.** `value={value()}` compiles to a `get value()` whose signal read runs inside the component's untracked read (`STRICT_READ_UNTRACKED`, fails the test through `test/setup.ts`); through a JSX spread (`{...spread}`) the read is attributed to the `merge` key bag the compiled `mergeProps` creates. Reads of statically-passed props are lazy plain getters and are NOT diagnosed. This corrects the phase-0 note (which claimed planted props reads are never diagnosed) — it is the planted-regression drill for the diagnostics gate.
- **SSR post-processing of markup is dead.** 1.x `Select` patched `selected` into the server string; in 2.0 bind `value` directly on `<select>` (the compiler emits `ssrSelect`) and let `<option>`s render _beneath it as `props.children`_ so `ssrOption` finds the select's owner. A `children()` memo above the select resolves the options outside it (no `selected`, and the hydration keys drift). Check every other component that string-patches SSR output.
- **Server and client must create the same owners before an element** or its hydration key drifts (`Hydration key miss for "1"`). `createEffect` allocates an owner on both sides, so in a component with a server/client branch (Textarea, Select) register the effects _before_ the `isServer` branch. The `children()` memo likewise allocates ids; render `props.children` directly where the server needs it under a specific owner.
- **`useAnchoredPanel` reads the trigger/panel refs in the effect's APPLY step, which is untracked — never in its compute.** The compute runs before the open panel's `<Show>` body exists (the ref is still `undefined`), so a ref captured in the compute silently skips anchoring _and_ the focus-into-panel step. Reading the plain-variable refs in the apply is not an untracked-read diagnostic; a signal-backed accessor is. Consequences: nothing reachable from an apply step may read a signal or memo — pass the value through a plain variable set before the triggering write (`pending_focus` in dropdown.tsx), and untracked reads reach further than the effect itself (`focus()` in `onShown` fires blur on the previously focused input, so that blur handler runs inside the apply — DatePicker's `committed_text` keeps its decision in a plain variable). A component whose anchor moves while open (ContextMenu's pointer rect) mirrors the target into a plain variable and tracks the change through an accessor the compute step reads (`avoidCollisions: () => Boolean(anchorState())`).
- **Test environment quirks:** happy-dom's `textContent = 0` writes `""` (patched in `test/setup.ts`, so `<span>{0}</span>` renders `0`); `MutationObserver` callbacks (Select's option-change re-sync) land a task later, so tests `await` a `setTimeout(0)`.
- **The hydration runner's two sides must compile with the same `dev` flag** (`test/hydration.ts` compiles the server child and the client both with `dev: true`): dev adds owner/key bookkeeping, and an asymmetric pair breaks keys for any rendered `<Show>`.
- **Build: `bun --bun tsup`** (the esbuild plugin and `solid-compile.ts` use `Bun.*`; plain `tsup` runs under node and fails with `Bun is not defined`). The `.jsx` builds (`solid` condition) need `esbuild` option `jsx: "preserve"` set explicitly in `tsup.config.ts` — tsup does not forward tsconfig's `jsx`, and without it esbuild lowers the JSX to `React.createElement` (invisible in `dist/*.js`, and fatal for an Astro/Vite consumer). Always assert `grep -c "React.createElement" dist/*.jsx` is 0.

- **Async state (phase 2).** A component holds async state only if it starts the async work itself.
- **Boundaries replace only the DOM they wrap.** State that must stay on the same node (tone, role, class) needs a mirror a handler writes when the promise settles. toastPromise keeps the `<li>` and flips its role between status and alert this way.
- **`isPending(() => asyncMemo())` outside `<Loading>` trips `ASYNC_OUTSIDE_LOADING_BOUNDARY`** and defers the root mount. Keep every read of the memo, including a JSX attribute that calls `isPending`, inside one boundary; after its first render the boundary keeps showing its content during later attempts. `isPending` on an always-answered deferred is safe outside `<Loading>`; on an uninitialised node it isn't.
- **A memo whose compute is `async () => {}`** always returns a promise: pending on first read, deferring mount. Use a synchronous compute that returns a promise only when it has to.
- **A compute that returns a never-settling promise** (`createDeferred` included) leaves every reader parked across later landings. Answer synchronously and surface the state through `isPending` plus the committed value (`useAsyncOptions` returns `previous ?? []` while closed).
- **An effect consuming an async source needs `createEffect(compute, { effect, error })`.** The plain two-arg form crashes on rejection.
- **Tests:** a deferred that never settles hits bun's 5s timeout and leaks module-level queue state into later tests, so make every fake attempt settle. Write `await waitFor(() => { … })` with braces. Accessible names include `description`, so an exact `getByRole` name match fails when one is present.
- **Free-mode async Combobox closes on any landed-empty search after typing.** The flag lives until `close()`/`openPanel()`, not per landing.
- **Post-disable refocus (AlertDialog retry focus).** A promise settle handler that must touch the DOM after a pending state clears cannot run synchronously: the flush that re-enables the control hasn't committed yet, and `focus()` on a disabled element is a no-op (happy-dom refuses it too). Call `onFlush(cb)` from the settle handler — it runs after the pending flush commits, before the browser paints — and if the target is still `disabled`, retry via `onFlush` until it is enabled (or `!isConnected`). `onFlush` from a promise continuation emits no owned-scope diagnostic. A failed attempt thus refocuses Confirm (the retry the error message asks for), and focus never escapes the dialog while an attempt is pending: `handleConfirm` parks focus on Cancel before the busy Confirm gets disabled.
- **Async Combobox stale-results contract (0.5.x critic fixes).** While a refetch runs the panel keeps `aria-busy="true"` (the docs-shots dimming hook: `.combobox-menu[aria-busy="true"] .combobox-option { opacity: 0.6 }`), the highlight is held clear, select mode ignores Enter entirely (gated on `asyncState.pending()` in the keydown handler) and free mode commits the typed text. A landed TYPED search re-highlights the first enabled match via the landing effect (`expecting_landing` is the typed-since-open flag; an ArrowDown-open's first landing still highlights nothing — the "loaded rows" test pins that). Testing a non-Error rejection reason fights two lint rules at once (`prefer-promise-reject-errors` + `no-unnecessary-type-assertion`): narrow the executor's reject param — `new Promise((resolve, reject_value: (reason: Error) => void) => …)` — and downcast an `unknown` variable; then the assertion is necessary and the reject typechecks.

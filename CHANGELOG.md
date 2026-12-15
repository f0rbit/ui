# Changelog

## 0.4.1

### Fixes

- **Tooltip stays inside the viewport.** While open, the bubble renders in the top layer (`popover="manual"`, set imperatively on open) and is pinned to the trigger by the same anchor as `Popover`: `placement` is the preferred side, the bubble flips to the other side when it doesn't fit and shifts inward at the viewport edges, so a tooltip on a control at the top of the screen opens below it. Hover/focus show/hide, `aria-describedby` and Escape are unchanged; without the Popover API the CSS-placed fallback remains. `place()` in `anchor.ts` gains an `align: "center"` mode.
- **SegmentedControl labels are optically centred.** `.segmented-label` uses `text-box: trim-both cap alphabetic` behind `@supports` (Chrome 133+, Safari 26), with a matching `min-height` on the item so heights are unchanged. Where `text-box` is unsupported the rendering is unchanged.

## 0.4.0

One release for eight issues: open menus and popovers now render in the **top layer** and are placed, flipped and clamped by a measured anchor (`Popover`/`Dropdown` #31), the `CommandPalette` ranks commands with a mockup-derived `rank` and two orders (`#34`), `Modal` gains an initial-focus model and a full-height placement (`#29` `#35`), and the look side unifies menu hover states, adds a latched pressed Button state, invisible 44px touch hit areas under coarse pointers and a shared `Icon*` glyph set (`#30` `#32` `#33` `#36`).

### Breaking

- **Popover/Dropdown positioning (#31).** Open panels render in the top layer (`popover="manual"`, set imperatively on open) and are placed by JS: flipped to the other side when the preferred side doesn't fit, shifted into the viewport horizontally, and capped by an available-height so tall panels scroll. `--z-dropdown` no longer applies while open, overrides of `top`/`left`/`right` on `.popover-*`/`.dropdown-menu` no longer take effect when open, and `min-width: max(100%, …)`-style tricks must use the new `--anchor-width` hook. Without the Popover API (or in happy-dom) the 0.3.x absolute placement is the fallback. New `avoidCollisions` (default true) and the `--anchor-width`/`--anchor-available-height` hooks.
- **CommandPalette `filter` is removed (#34).** `rank?: (query, command) => number | null` replaces it — lower scores sort first, `null` (and non-finite scores) hide. `order` picks the layout: `"group"` (default; groups ordered by their best score, ties by first appearance, ungrouped first — with the default rank this reproduces 0.3.0's order exactly) or `"ranked"` (one flat score-ordered list, a header re-emitted per run of the same group).
- **Modal initial focus (#29).** The default focus order is an element with `autofocus`, then the first focusable that isn't the header ×, then the dialog — the × is never the default target. `initialFocus?: "dialog" | (() => HTMLElement | null | undefined)` overrides it. Selector-string refocusing and the microtask re-focus workarounds can be deleted; add `autofocus` to the field that should get the caret.
- **Touch hit areas (#33).** Under `pointer: coarse`, invisible `::after` hit areas extend Button, SegmentedControl items (block axis), Checkbox, Toggle, Clamp's toggle and Badge remove toward `--tap-target` (2.75rem), with the axis rule (contiguous rows never extend along their stacking axis), the adjacent-button rule (neighbouring buttons never extend into each other) and the destructive-adjacent rule (Badge remove never covers its own chip label). **No visual size changes on any device**; `--tap-target: 0px` opts out. List rows, Tabs, Input/Select, the Tree toggle and inner widths of button runs stay as-is (flagged in the plan).
- **Dropdown/palette row states (#30).** The 2px accent bar is gone everywhere. Hover is `--bg-alt`; the keyboard highlight (Dropdown `:focus-visible`, palette `[aria-selected="true"]`, MultiSelect `[data-highlighted]`) is `--bg-alt` + an inset 2px `--focus` outline — the NavItem/ListRow recipe. MultiSelect's highlight is no longer `.dropdown-item.active` (`.active` keeps its "selected" meaning).
- **Button `aria-pressed` is styled (#32).** `[aria-pressed="true"]` latches the 14% tone wash with tone-coloured text (18% while also hovered; secondary also tints its edge). New `pressed?: boolean` renders the attribute; a raw `aria-pressed` gets the look too, and `pressed` wins over it.
- **Chevron (#36).** Renders through the shared `Svg` (24-grid, stroke 2, class `icon`), `aria-hidden="true"` by default, and `facing` is `"right" | "down"` only — use the `Icon*` set for other glyphs.

### Migration

| Area                               | 0.3.x                                                                                                   | 0.4.0                                                                                                                                                                                                                 | What to do                                                                                                                                                                                                                                                                                |
| ---------------------------------- | ------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Modal initial focus (#29)          | The first focusable, usually the header ×                                                               | `[autofocus]` → the first non-× focusable → the dialog. The × is never the default. New `initialFocus`.                                                                                                               | Delete the microtask re-focus workarounds and the `.modal-body:focus` overrides. Add `autofocus` to the field that should get the caret (#29).                                                                                                                                            |
| Dropdown and palette hover (#30)   | A 2px accent left bar on hover/focus (Dropdown) and on selected (palette), with labels inset 2px        | No accent bar. Hover `--bg-alt`. The keyboard highlight (Dropdown `:focus-visible`, palette `aria-selected`, MultiSelect `data-highlighted`) is `--bg-alt` + an inset 2px `--focus` outline. Labels move 2px left.    | Delete overrides targeting `.dropdown-item { border-left-color }`. Selectors on MultiSelect's `.dropdown-item.active` → `[data-highlighted]` (#30).                                                                                                                                       |
| Popover/Dropdown positioning (#31) | `position: absolute` in the wrapper: clipped by overflow ancestors, never flips, z-index `--z-dropdown` | Open panels render in the top layer (`popover="manual"`), placed by JS, flipped and shifted at viewport edges. `--z-dropdown` no longer applies when open. New `avoidCollisions` and `--anchor-*` hooks.              | Delete layout-derived `placement` logic. Overrides of `top`/`left`/`right` on `.popover-*`/`.dropdown-menu` no longer take effect when open: use `placement`/`align` (#31).                                                                                                               |
| CommandPalette `filter` (#34)      | `filter?: (q, c) => boolean`                                                                            | Removed. `rank?: (q, c) => number \| null`, plus `order`.                                                                                                                                                             | `filter={f}` → `rank={(q, c) => (f(q, c) ? 0 : null)}`. This is a compile error at every site (#34).                                                                                                                                                                                      |
| Touch hit areas (#33)              | Hit area = the visual box                                                                               | Under `pointer: coarse`, invisible `::after` hit areas reach `--tap-target` (44px) on Button, SegmentedControl (block axis), Checkbox, Toggle, Clamp toggle and Badge remove (block axis). **No visual size change.** | Delete phone overrides that grew controls (a style choice now). Smoke tests asserting ≥ 44px boxes must assert hit areas (`elementFromPoint` at the extended edge) and drop the flagged controls. Keep adjacent controls ≥ (44 − size) / 2 apart. Opt out with `--tap-target: 0px` (#33). |
| Button `aria-pressed` (#32)        | Unstyled                                                                                                | Styled (the latched 14% tone wash), with a new `pressed` prop                                                                                                                                                         | Delete app `.btn[aria-pressed]` rules (#32).                                                                                                                                                                                                                                              |
| Chevron (#36)                      | No `aria-hidden`                                                                                        | `aria-hidden="true"` by default (overridable), plus `class="icon"`; `facing` is `"right" \| "down"` only                                                                                                              | Pass `aria-hidden={false}` + `role="img"` + a label if a chevron was meant to be announced (#36).                                                                                                                                                                                         |

### Added

- The `Icon*` set (#36): `IconClose`, `IconSearch`, `IconMore`, `IconExternal`, `IconBookmark` (with `filled`) and `IconProps` — one shared `<svg>` wrapper (24-grid, stroke 2, 16px default, `aria-hidden`, `class="icon"`), now also behind Chevron, the Modal/Banner/Toast close copies and the palette's search glyph.
- `Button pressed` (#32): the toggle-button state, rendered as `aria-pressed` and styled by the attribute (see Breaking).
- `--tap-target` (#33): the 2.75rem hit-area size and its opt-out; the coarse-pointer hit-area rules live in one block in `_base.css`.
- `Popover`/`Dropdown` `avoidCollisions` (#31): exact preferred placement with no flip or clamp when false — the panel still renders in the top layer. The `--anchor-width` / `--anchor-available-height` custom properties expose the measured geometry to CSS (the dropdown's `min-width` uses the first).
- `Modal initialFocus` and `placement="full"` (#29 #35): `"dialog"` or a getter (a `null` result falls through to the default order), and an edge-to-edge, square-cornered placement whose body scrolls under a pinned header.
- `CommandPalette rank` and `order` (#34): the ranking hook and the `"group"`/`"ranked"` layouts, with group headers stable across refiltering and the highlight always starting on the best match.
- Types: `CommandPaletteOrder`, `ModalInitialFocus`.

### Fixes

- Escape inside a Popover or Dropdown that lives inside a Modal closes only the overlay: both components hold Escape with a native keydown listener on their own wrapper and stop its propagation only when they actually closed something; Modal's document-level listener still owns the second press (#31).
- Modal's focus trap no longer lets Shift+Tab escape when the dialog itself holds focus — focus on the dialog is treated as "before first" (#29).
- Popover/Dropdown panels are no longer clipped by `overflow`, `transform`, `filter`, `contain` or `container-type` ancestors, and no later sibling stacking context covers them, because the open panel's containing block is the viewport (#31).

### Tests

- Unit: `anchor.ts`'s pure `place()` (flip, neither-side-fits, align end, the left clamp, `avoidCollisions false`, zero/negative space) and `remToPx`; the mockup ranking for "bo" plus custom rank, null-hides, non-finite-hides and both orders (`command-palette.test.tsx`); the Modal focus order (autofocus, footer-first, dialog fallback, `initialFocus` getter and its null fallthrough) and the trap's Shift+Tab/Tab from the dialog; Popover/Dropdown Escape-next-to-a-Modal and the no-Popover-API fallback path; `Button pressed`; the `Icon*` set; MultiSelect's `data-highlighted`; and pressed-tone pairs in `tokens.contrast.test.ts` (#32).
- Harness: SSR cases for a closed `Modal placement="full"`, a closed palette with `rank` + `order="ranked"` and a `Popover avoidCollisions={false}`; hydration cases for closed Popover/Dropdown markup carrying the new props.
- New `docs:shots` checks — Phase 1: `row-states-dropdown`, `row-states-palette`, `row-states-multiselect`, `button-pressed`, `tap-visual-unchanged-*` (button, segmented-control, checkbox, badge, pagination, nav-list, tabs, modal, dropdown), `tap-no-steal-*` (button, pagination, segmented-control, checkbox, toggle, badge, chip-input, banner, code-block, collapsible, modal), `tap-hit-area-toolbar`, `tap-hit-area-segmented`, `tap-hit-area-checkbox`, `tap-hit-area-badge`, `tap-hit-area-modal`, `tap-opt-out`, `tap-fine-390` and `icon-sizes`. Phase 2: `popover-escape-clip`, `popover-transform`, `dropdown-flip`, `dropdown-in-modal`, `modal-initial-focus`, `modal-full-390`, `command-palette-ranked` and `tap-no-steal-dropdown-open` — every check in both themes.
- New interaction shots: `popover__clip-open`, `dropdown__flip-open`, `modal__full-open` (390px) and `command-palette__ranked`.

## 0.3.0

A breaking release for `Dropdown`'s trigger and `Tabs`' controlled API, plus keyboard menus, overflow tab lists, `NavList`, `CommandPalette`, an opt-in prose stylesheet and a bottom-sheet `Modal` (issues #14–#25).

### Breaking

- **Dropdown is opened by a render-prop trigger.** `<DropdownTrigger><Button …>Menu</Button></DropdownTrigger>` becomes `<Dropdown trigger={(p) => <Button … {...p}>Menu</Button>}>`. `DropdownTrigger` is deleted with no deprecated path; `DropdownTriggerProps` is now the type of the props `trigger` hands you — spread them onto your element. The menu gains `menu`/`menuitem`/`separator` roles and a full keyboard model, a bounded width, a `shortcut` slot and an `align` prop.
- **Tabs `value` now controls the selection.** With `value` set, Tabs defers to it and only a user action calls `onValueChange`; click-dispatch workarounds from 0.2.x can be deleted. With no `onValueChange` the selection is frozen — use `defaultValue` for uncontrolled use.
- **TabList restyled for overflow.** The hairline is an inset shadow instead of a `border-bottom` (the `-1px` margin seam is gone), focus is an inset outline, tabs are `nowrap` and non-shrinking, and a list wider than its box scrolls horizontally with edge fades and a `data-overflow` attribute.
- **Modal drops the browser dialog padding** (`.modal { padding: 0 }`), so the header and footer hairlines run edge to edge. New `placement="sheet"` anchors the dialog to the bottom edge of the viewport.
- **Badge `shape="plain"`** is the bare count/label text with no chrome, for counts beside a label.
- **ListRow plain titles render as `span.list-row-label`**, so `titleLines` clamping works for every branch; `ListRow` gains `titleLines`/`leadingAlign`/`trailingAlign` and a bordered `ListRowGroup`.
- **Status `variant="dot"`** is the bare status dot, and the new `--space-ml` token sits between `--space-md` and `--space-lg`.

### Migration

| Area                               | 0.2.x                                                                                                                          | 0.3.0                                                                                                                                                                                            | What to do                                                                                                        |
| ---------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------- |
| Dropdown trigger                   | `<DropdownTrigger><Button …>Menu</Button></DropdownTrigger>`                                                                   | `<Dropdown trigger={(p) => <Button … {...p}>Menu</Button>}>`; `DropdownTrigger` removed, no alias; `DropdownTriggerProps` is now the spread-props type                                           | Rewrite every trigger as a render prop and spread `{...p}` onto your element (#15)                                |
| Dropdown menu                      | No menu roles or keyboard model; unbounded width; no shortcut slot or alignment                                                | `width: max-content` within `min-width: 12rem` / `max-width: 20rem`; `menu`/`menuitem`/`separator` roles; keyboard model (arrows wrap, Home/End, Escape returns focus); `shortcut` slot; `align` | Nothing unless you styled `.dropdown-menu` widths or scripted the open menu with clicks (#14 #15)                 |
| Tabs `value`                       | `defaultValue` only; switching a controlled tab meant dispatching a click on the tab button                                    | `value` controls the selection; user actions call `onValueChange`                                                                                                                                | Pair `value` with `onValueChange`; delete the click-dispatch workarounds (#16)                                    |
| TabList                            | `border-bottom` hairline with a `-1px` margin seam; box-shadow focus ring; shrinkable tabs                                     | Inset-shadow hairline; inset focus outline; `nowrap`, non-shrinking tabs; `overflow-x` scroll with edge fades; `data-overflow`                                                                   | Re-check seams that relied on the border and any `.tab-list` width overrides (#17)                                |
| Modal                              | Browser dialog padding inset the header/footer hairlines from the dialog edge; one centred placement                           | `.modal { padding: 0 }`; `placement="sheet"` anchors to the bottom edge (capped at `min(100%, 40rem)` and centred on wide screens)                                                               | Move any custom `.modal` padding into `ModalHeader`/`ModalBody`/`ModalFooter` (#25)                               |
| Badge / ListRow / Status / spacing | Badge `pill`/`square` only; ListRow plain titles unclamped with no layout props or grouping; Status pill only; no `--space-ml` | Badge `shape="plain"`; ListRow `titleLines`/`leadingAlign`/`trailingAlign` + `ListRowGroup` (plain titles render as `span.list-row-label`); Status `variant="dot"`; `--space-ml: 1rem`           | Use `shape="plain"` for quiet counts; adopt the ListRow props instead of hand-rolled flex hacks (#18 #19 #23 #24) |

### Added

- `NavList`, `NavGroup`, `NavItem` (#20): a sidebar `<nav>` with a roving single tab stop over items and group headers (Up/Down move and stop at the ends, Home/End jump, Right/Left expand/collapse a collapsible group), collapsible groups (collapsed bodies stay rendered under `hidden`, so filtering, counts and find-in-page still work), `count` rendered as a plain Badge and `aria-current` on the current item. Types: `NavListProps`, `NavGroupProps`, `NavItemProps`.
- `CommandPalette` (#22): a ⌘K-style palette over a Modal. A combobox filters `commands` by case-insensitive substring over `label` + `keywords` (a `filter` prop overrides it), ungrouped commands first, then groups in first-appearance order; arrows move the highlight (wrapping, skipping disabled), Enter or a click runs the command and closes. Types: `CommandPaletteProps`, `CommandPaletteCommand`.
- `@f0rbit/ui/styles/prose` (#21): a standalone, opt-in stylesheet for long-form content — not part of `styles.css`. Hooks `--prose-font` (article font) and `--prose-measure` (article max-width, typically `68ch`); every rule excludes `.not-prose` subtrees; tables scroll inside their own block instead of stretching the page.
- Phase 1 additions: `DropdownMenu align` and the `DropdownItem shortcut` slot (#15), `Modal placement="sheet"` (#25), `Badge shape="plain"` (#23), `Status variant="dot"` (#19), `ListRow titleLines`/`leadingAlign`/`trailingAlign` and `ListRowGroup` (#18), and the `--space-ml` token (#24).

### Fixes

- Tabs' controlled API works: `value` selects and `onValueChange` reports user selection only (#16).
- Dropdown menus keep a readable width — `max-content` capped between 12rem and 20rem — with one-line items even in a narrow column (#14).
- ListRow layout: `titleLines` clamps whichever branch the title rendered — link, button or plain label (#18).

### Tests

- Harness: SSR and hydration cases for `NavList` (a current link item, a count, a collapsed group, an item with leading + trailing) and an SSR case for `CommandPalette` (a closed palette renders no server markup, so it has no hydration case), plus a `NavItem` slot-read case in `slots.test.tsx`.
- New `docs:shots` checks: `tabs-overflow-390`, `dropdown-width`, `dropdown-keyboard-focus`, `tabs-focus`, `list-row-clamp-390`, `nav-list-390`, `command-palette-open`, `command-palette-390`, `prose-390` and `modal-sheet-390`.

## 0.2.5

Two look changes: a brighter accent in dark mode, and transparent fields with a clear edge in light mode. Light accent and dark fields are unchanged.

### Changes

- **Dark `--accent` is brighter.** `oklch(70% 0.035 280)` → `oklch(80% 0.04 280)`. Links, primary labels and edges, the accent Badge, the checked Checkbox and the focused field edge all follow. Contrast on `--bg` goes 6.61:1 → 9.44:1, on `--bg-alt` 5.63:1 → 8.05:1; the accent on the primary hover/active washes is 8.13:1 / 7.11:1 and the accent Badge label 7.79:1. The primary hover label (`--fg` on the 8% wash) is 15.28:1.
- **Dark `--focus` matches the accent's lightness.** `oklch(72% 0.1 280)` → `oklch(80% 0.09 280)` (9.36:1 on `--bg`, 7.98:1 on `--bg-alt`), so the ring isn't dimmer than the accent edge it surrounds.
- **Light fields are transparent with a clear edge.** Input, Textarea, Select and the inputs inside ChipInput and MultiSelect no longer have a grey fill in light mode. New tokens, read by `.input`/`.textarea`/`.select`:

  | Token                  | Light                                                         | Dark                              |
  | ---------------------- | ------------------------------------------------------------- | --------------------------------- |
  | `--field-bg`           | `transparent`                                                 | `var(--bg-alt)` (as before)       |
  | `--field-border`       | `oklch(62% 0.02 290)`: 3.34:1 on `--bg`, 3.25:1 on `--bg-alt` | `var(--border)` (as before)       |
  | `--field-border-hover` | `var(--fg-faint)` (5.51:1)                                    | `var(--border)` (no hover change) |

  Hover darkens the edge, except on a focused, disabled or errored field (`error`, or inside an errored `FormField`). Focus (`--accent`), error (`--error-fg`) and disabled (`--opacity-disabled`) are unchanged. Override the three tokens to restyle every field.

### Tests

- Contrast: field text and placeholder on `--field-bg` over `--bg`/`--bg-alt`, the focused field edge, a 3:1 floor for the light field edge on `--bg` and `--bg-alt` (hover stronger than rest), dark fields keep `--bg-alt`/`--border`, and the dark accent is pinned at 9.44:1.

## 0.2.4

Fix found in devpad production: a bound `value` on `Textarea` and `Select` didn't show after hydration. The task editor's description was empty, its selects showed their first option, and the blog post editor's body was empty.

### Fixes

- **`Textarea` and `Select` show their bound `value` in server-rendered and hydrated islands.** Both rendered `value` as an attribute. Browsers ignore a `value` attribute on `<textarea>` and `<select>`, and Solid skips property writes while hydrating, so the bound value never reached the element.
  - `Textarea`: the server renders `value` as the element's text (escaped by Solid). The client sets the `.value` property after hydration and whenever `value` changes.
  - `Select`: the server adds `selected` to the `<option>` whose `value` attribute matches, so the first paint and a page that never hydrates are right. This works for static options, `<For>` and `<optgroup>`. The client sets `.value` after hydration and whenever `value` or the options change, so an option added later still gets selected. An option without an explicit `value` attribute is only selected on the client. `multiple` takes a `string[]`.
  - Controlled use (`value` with `onInput`/`onChange`) and uncontrolled use (no `value`) behave as before. `null`/`undefined` leaves the element alone.
  - Audited the other value-bearing components. `Input`, `ChipInput`'s and `MultiSelect`'s inputs, `Checkbox` and `Toggle` render `<input value>`/`<input checked>`, which browsers honour as the default, so they were already right after hydration.

### Tests

- Hydration harness: cases can now assert on the DOM, on the parsed server markup (first paint) and after hydrating. New cases: `Textarea` (escaped and multi-line values, uncontrolled), `Select` (static options, options from `For`, an escaped value in an `optgroup`, uncontrolled), `Input`, `Checkbox`, `Toggle` and `ChipInput`. On 0.2.3 the Textarea and Select cases fail in both phases (empty textarea; first option selected).
- DOM tests: Textarea and Select follow value changes, controlled `onInput`/`onChange` round-trips, uncontrolled typing is left alone, a value set before its option exists is selected once the option arrives, and `multiple` selects every match.
- New `docs:shots` check: the Input page's bound Textarea and Select show their values in the served HTML, parsed by Chromium before any JS, and in the hydrated island.

## 0.2.3

Fixes found while devpad adopted 0.2.2: slots that were built for a branch that never renders (which broke hydration), empty cells in StatStrip, long Tree rows on narrow screens, a Popover that can open without taking focus, and a page-level `ErrorState`.

### Fixes

- **Slots are built only when their branch renders (hydration).** `slot()` now resolves a JSX prop lazily, on first use, instead of when the component is created. Before, a slot passed to a branch that doesn't render was still built: the server spent a hydration key on it but emitted no markup, so the client failed with "Hydration Mismatch" / "e is not a function". Affected in 0.2.2:
  - `Step`: `icon` when `status="completed"` (the check mark renders instead). This was devpad media's how-it-works failure.
  - `Section`: `empty` when the section has a body, and `title`/`description`/`actions`/`empty` when `hideWhenEmpty` hides an empty section.
  - Audited the rest: `Banner`, `ListRow`, `PageHeader`, `Fieldset`, `ProgressRing` and `Empty` render every slot they build. The memoised array props (`items`, `columns`, `rows`, `delta`) and `Tooltip`'s trigger are always rendered.
- **StatStrip never shows an empty cell.** Cells wrap at `columns` per row (2 at ≤ 640px) and grow, so a short last row stretches to the full width: 3 stats on a phone are 2 + 1, 5 in four columns are 4 + 1. The strip is a wrapping flex row now, not a grid. `columns`, the `--stat-strip-columns(-narrow)` vars and the markup are unchanged.
- **Tree rows truncate on narrow screens.** `.tree-content` has `min-width: 0`, so a long row shrinks instead of pushing past the screen and the actions off it. The toggle and actions don't shrink. A plain label now renders as `.tree-content.tree-label` and truncates with an ellipsis; in `renderNode`, `class="truncate"` on the returned element truncates the same way.

### Added

- `Popover` `focusOnOpen?: boolean` (default `true`). With `false` the panel opens without moving focus, for a panel driven by a selection elsewhere. Escape and an outside click still close it, and focus is never trapped. Escape now returns focus to the trigger only when focus was inside the panel, in both modes, so closing a panel never pulls focus from elsewhere on the page.
- `ErrorState`: a page-level state for 401/404/500 pages. It has a mono `code` line, a ~26px semibold heading (`h1` by default, `level={2}` inside a page with one), a `description` capped at 44ch and an `actions` row. It is left-aligned by default, with `align="center"` to centre it, and uses tokens only. It renders a `<section>` labelled by its heading. Use it when the state is the page; `Empty` stays the in-section placeholder. Type: `ErrorStateProps`.

### Tests

- Hydration harness: a completed `Step` with an `icon`, a `Section` with a body and an `empty`, a hidden `hideWhenEmpty` Section, `PageHeader` with centred actions, and `ErrorState`. The first three fail on 0.2.2 ("Unable to find DOM nodes for hydration key").
- Slot reads: unused slots are read 0 times (`Step` completed, `Section` with a body or hidden), and `ErrorState` reads each slot once.
- Popover: default focus move and restore, plus `focusOnOpen={false}`: focus stays put, Escape and outside click close it, and Tab isn't swallowed.
- New `docs:shots` checks: StatStrip with 3 and 5 stats at 1280px and 390px leaves no uncovered width in any row, and long Tree rows at 390px stay inside the screen and truncate, with their actions inside the row.

## 0.2.2

Visual fixes found while devpad adopted 0.2.1: a tinted accent Badge, stronger outline card edges and skeletons in light mode, line-only MiniCharts for shared bands, and readable Modal text in dark mode. The accent colour itself is unchanged.

### Changes

- **Accent Badge is tinted, not filled.** `variant="accent"` now matches the other tones: a 10% accent fill (`color-mix(in oklch, var(--accent) 10%, transparent)`), `--accent` text and a 35% accent edge. The label reaches 5.67:1 in both themes. It no longer uses `--accent-fg`.
- **Outline card edge.** New token `--border-card`: light `oklch(85% 0.01 290)` (1.44:1 against `--bg`, up from `--border`'s 1.19:1), dark `var(--border)` (unchanged). `.card-outline` uses it. The interactive hover still goes to `--fg-faint`, and elevated cards keep `--border`.
- **Skeleton.** New token `--skeleton`: light `color-mix(in oklch, var(--fg) 9%, var(--bg))` (a touch darker, 1.30:1 against `--bg`, up from 1.09:1). Dark is unchanged (`color-mix(in oklch, var(--bg-alt) 60%, var(--border))`). `.skeleton-bar` reads it.
- **MiniChart fills.** When two or more series with points share a band, they draw lines only, because overlapping area fills muddy each other. A lone series keeps its fill. The main and sub bands count separately, so one main series plus an errors sub band keeps both fills.

### Fixes

- **MiniChart's hidden data table no longer inflates the page.** A `<table>`'s height is only a minimum, so the 1px sr-only table still grew to fit every row (a 7-day hourly series made the page ~3,700px taller). The table now sits in a visually-hidden wrapper div (`.mini-chart-table-wrap`, the `.sr-only` pattern) that it can overflow. No other visually-hidden table or `display:table` element exists in the library.
- **Modal text in dark mode.** `.modal` is a `<dialog>`, whose browser default text colour is black, so dark-mode body text was black on near-black. `.modal` now sets `color: var(--fg)`.

### Tests

- Contrast: the accent badge label on `--bg` plus its 10% tint (≥ 4.5:1, both themes), and the light outline card border against `--bg` (≥ 1.4:1 and at least 0.2 above `--border`). The card edge is decorative, so it isn't held to the 3:1 UI bar.
- MiniChart: fill per band (single series, two main series, main + sub, two main + sub, two sub, empty series, inline).
- New `docs:shots` checks: the Modal body colour equals `--fg` (both themes), the outline card border equals `--border-card`, and a 168-point MiniChart doesn't make the page taller than its content. Plus a DOM test for the table wrapper.

## 0.2.1

Fixes found while devpad adopted 0.2.0: hydration of components with JSX slots, plus `StatStrip`, per-item SegmentedControl attributes, `PageHeader` `actionsAlign` and KeyValue rows under Astro.

### Fixes

- **Slot props are read once (hydration).** An inline JSX prop compiles to a getter that builds the element on every read, so a slot read in both a `<Show when>` guard and its body was built twice. In a hydrated island that consumed extra hydration keys and failed with "Hydration Mismatch", "template is not a function" or "e is not a function", or with missing or duplicated nodes. Every JSX slot is now resolved once:
  - `ListRow`: `leading` (it was read 3×), `title`, `subtitle`, `trailing`. `title` is also no longer rebuilt when `selected` changes.
  - `Banner`: `title`, `children`.
  - `Section`: `title`, `description`, `actions`, `empty` (the Section + Show + DataTable failure).
  - `PageHeader`: `breadcrumb`, `meta`, `description`, `actions`.
  - `Fieldset`: `description`. `ProgressRing`: `children`. `Empty`: `icon`. `Step`: `icon`, `children`.
  - The array props `SegmentedControl` `items`, `Breadcrumb` `items` and `DataTable` `columns`/`rows` are now read once, so JSX labels and headers inside them aren't rebuilt.
  - Workarounds that build slot JSX into a local `const` keep working and can be removed.
  - A slot now counts as empty when it resolves to nothing (`null`, `undefined`, booleans, `""`). For example, `ListRow leading={null}` no longer renders an empty leading cell.
- **KeyValue under Astro.** A static `<KeyValue>` with `<dt>`/`<dd>` children in an `.astro` page gets its rows wrapped in `<astro-static-slot>`, which defeated `.kv > dt`. The wrapper is now `display: contents` and the row rules also match through it, with unchanged specificity.

### Added

- `StatStrip`: stats joined into one bordered strip with hairlines between cells. Props: `items` (or `<Stat>` children), `columns` (default 4, at most 2 at ≤ 640px) and `label` (role="group"). Types: `StatStripProps`, `StatStripItem`.
- `Stat` `delta?: { value, tone?, direction? }`: a change under the label, coloured by `tone` (`--{tone}-fg`), with an optional ↑/↓/→ arrow. Types: `StatDelta`, `StatDeltaTone`, `StatDeltaDirection`.
- `SegmentedControl` items take `attrs?: Record<string, string | undefined>`, extra attributes for the item's `<a>`/`<button>`, e.g. `data-testid`. A `class` is appended; the control's own role, `aria-*`, `href` and `type` win.
- `PageHeader` `actionsAlign?: "end" | "center" | "start"`. `"end"` is the default and unchanged; `"center"` puts the actions on the title row; `"start"` tops them. Type: `PageHeaderActionsAlign`.

### Tests

- `bun run test:hydration` (in `gate` and CI) server-renders each case in `test/hydration-cases.tsx` and hydrates it in happy-dom with Solid's browser build. It fails on a hydration error or a changed element tree.
- `src/components/slots.test.tsx` counts the reads of every JSX-bearing prop, including across a re-render.
- New `docs:shots` checks: KeyValue rows through both Astro slot wrappers, StatStrip columns at 1280px and 390px, and PageHeader `actionsAlign="center"`.

## 0.2.0

A breaking release: generated tokens with tone triplets, a required Button `variant`, library accessibility fixes, 19 new components, and the repo's first tests (DOM harness, contrast test, SSR smoke).

### Migration

| Area           | 0.1.x                                                                    | 0.2.0                                                                                                                                       | What to do                                                                                                        |
| -------------- | ------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| Tone tokens    | `--success`, `--error`, `--warning`, `--info`                            | Removed, no aliases. Use the triplets `--{success,error,warning,info,neutral}-{bg,fg,border}`                                               | Surfaces use `-bg`, text uses `-fg`, edges use `-border`. The bare names were a surface colour often used as text |
| Spacing        | `--space-sm: 0.35rem`                                                    | `--space-sm: 0.375rem`                                                                                                                      | None unless you relied on the exact value                                                                         |
| Dark faint     | dark `--fg-faint: oklch(60% 0.03 290)` (3.80:1 on `--bg-alt`, fails AA)  | `oklch(68% 0.03 290)` (5.21:1)                                                                                                              | None                                                                                                              |
| Button variant | `variant` optional, default `primary` (filled accent)                    | `variant` is required: `"primary" \| "secondary" \| "ghost"`                                                                                | Add `variant` to every `<Button>`. A filled default maps to `primary`; a neutral one to `secondary`               |
| Button danger  | `variant="danger"`                                                       | Removed. Use `variant="secondary" tone="error"`                                                                                             | Replace every `danger`                                                                                            |
| Button tone    | none                                                                     | `tone?: "accent" \| "info" \| "success" \| "warning" \| "error"`; inherited from a `Banner`                                                 | Optional                                                                                                          |
| Primary recipe | Filled `--accent` background, `--accent-fg` label                        | Transparent fill, `--accent` (or tone) edge and label at weight 600; 8% tint on hover, 14% pressed, label `--fg` on hover                   | Raw `class="btn"` used as a primary button must become `class="btn btn-primary"`                                  |
| Card           | Filled `--bg`, `--shadow` by default; footer right-aligned with a margin | Default `variant="outline"` (no fill, no shadow); `variant="elevated"` for the old look. Footer is a space-between row pinned to the bottom | Add `variant="elevated"` where the shadow matters; check footers with several children                            |
| Card header    | A row: title left, description right-aligned beside it                   | A column: title, then description (`gap: --space-2xs`)                                                                                      | Put header actions in their own row/slot                                                                          |
| Card title     | weight 600                                                               | weight 500                                                                                                                                  | None                                                                                                              |
| Badge          | Read the bare tone tokens                                                | Reads the tone triplet; new `size`, `shape` (`"pill" \| "square"`) and `dot` props                                                          | Overrides of `.badge-*` colours should set the triplet vars                                                       |
| Select         | `<select class="select">`                                                | Wrapped in `<span class="select-wrap">` (custom chevron)                                                                                    | Selectors like `.parent > select` need `.select-wrap`                                                             |
| Icon Button    | `size="sm"` rendered like md; `size="lg"` was a ~66px square             | Square and exactly as tall as the text button of its size: sm 30, md 32, lg 38 (px); the lg icon scales to 1.25em                           | None                                                                                                              |
| Tab props      | `JSX.ButtonHTMLAttributes<HTMLButtonElement>`                            | `Omit<JSX.HTMLAttributes<HTMLElement>, "ref">`, plus `href` (renders a link tab) and roving tabindex                                        | Remove any `ref` passed to `Tab`                                                                                  |
| Tree           | Toggle button in the tab order                                           | Rows are one tab stop with arrow keys; the toggle has `tabIndex={-1}`                                                                       | Keyboard tests should use arrow keys                                                                              |
| Timeline       | `variant` per item                                                       | Adds `tone` (`variant` kept as an alias), `icon`, `meta`, `children` (expandable body), `defaultExpanded`; `TimelineTone` type              | None                                                                                                              |
| Empty          | Accepted only its own props                                              | Accepts and spreads div attributes, except `title`, which stays the heading prop (no native `title` tooltip); adds `size: "sm" \| "md"`     | None                                                                                                              |
| Modal          | Escape + overlay click                                                   | Adds a focus trap, focus restore, and `aria-labelledby` from `ModalTitle`                                                                   | None                                                                                                              |
| Collapsible    | Plain button                                                             | `aria-expanded`/`aria-controls`, content is a labelled region                                                                               | None                                                                                                              |
| Clamp          | Measured once                                                            | Re-measures on resize; the toggle has `aria-expanded`/`aria-controls`                                                                       | None                                                                                                              |
| Tokens source  | Hand-written `src/styles/tokens.css`                                     | Generated from `src/styles/tokens.ts`; `@f0rbit/ui/tokens.json` ships every token resolved per theme, and `tokens`/`TokenName` are exported | Import `tokens` instead of parsing CSS                                                                            |

### New components

`Banner` (+ `bannerToneVars`), `Toaster` (+ `toast`, `dismissToast`), `Tooltip`, `Popover`, `SegmentedControl`, `PageHeader`, `Section`, `Fieldset`, `KeyValue`, `KeyValueRow`, `ListRow`, `DataTable`, `CodeBlock`, `Skeleton`, `Breadcrumb`, `Kbd`, `Avatar`, `AvatarGroup` (+ `initials`), `Pagination` (+ `paginationItems`), `ProgressRing`, `MiniChart` (+ `niceTicks`, `linearScale`, `nearestIndex`, `formatCompact`, `formatNumber`, `formatDay`).

New exported types: `ButtonTone`, `CardVariant`, `BadgeSize`, `BadgeShape`, `TimelineTone`, and the props/option types of every new component.

### Component details

- `SegmentedControl` counts render as a `Badge size="sm"`, and `Fieldset` gains a `count` prop that does the same: one count look across the library. The control shrink-wraps (`width: fit-content`) even as a stretched flex child.
- `MiniChart` `compact` fits its two y ticks to the data (`820–1610` → `800 / 1.7k`) instead of starting at 0; `full` and the sub band keep 0. End labels hide while the crosshair readout shows.
- Checkbox: the unchecked edge rests on `--fg-faint` (5.4:1 light, 5.2:1 dark against its fill; was `--border`, ~1.2:1) and moves to `--fg-subtle` on hover.
- AvatarGroup overlaps by the 2px `--bg` ring only, so initials are never covered. Spinners keep their circle in a flex row (`flex-shrink: 0`, `aspect-ratio: 1`).
- `@f0rbit/ui/styles/starlight` no longer leaks into `.not-content` (component demos): the sidebar `aria-current` underline, list markers/indent, heading sizes and margin reset are scoped to Starlight's own content.

### New tokens

- Tone triplets: `--{success,error,warning,info,neutral}-{bg,fg,border}`
- Primary: `--primary-tint-hover`, `--primary-tint-active`
- Interaction: `--focus`, `--focus-ring`, `--scrim`, `--opacity-disabled`
- Code: `--code-bg`, `--code-fg`, `--code-border`
- Charts: `--chart-1` … `--chart-6`
- Scale: `--space-2xs`, `--space-ms`, `--text-2xs`, `--text-2xs-lh`, `--radius-sm`, `--radius-full`, `--shadow-sm`
- Stacking: `--z-base`, `--z-dropdown`, `--z-sticky`, `--z-overlay`, `--z-modal`, `--z-toast`, `--z-tooltip`

### Quality

- `bun test`: a happy-dom DOM harness with component tests (Modal trap/restore, Tabs/Tree keys, Collapsible aria, …), no mocks.
- `src/styles/tokens.contrast.test.ts`: every documented text pair ≥ 4.5:1 and UI boundary ≥ 3:1 in both themes, computed from `tokens.ts`.
- `bun run test:ssr`: every exported component server-renders without throwing.
- `bun run gate`: the full local verification.

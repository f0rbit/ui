# Changelog

## 1.5.1

### Fixed

- **Duration axis labels:** `durationTicks` (and so the Waterfall header axis) no longer labels an edge with a time the range does not reach: a 5 s run ended in "6 s". The first and last ticks are now the range's own start and end, nice values sit strictly between them, and an inner value that would crowd or repeat an edge label is left out. Waterfall hides an inner label only when it would touch an edge label. The returned ticks change for any range that does not end on a nice value.
- **Waterfall axis on narrow lanes:** extra columns could squeeze the lane until labels touched or overlapped. Inner labels now also hide in any lane under 260px, not only in a component under 500px, and a lane widens when its start and end labels would otherwise meet.
- **Docs kit tables:** the row lines of Markdown tables were all but invisible in light mode. They now use `--border`, like the library's tables, in both themes.
- **Docs kit disclosures:** "On this page", `<details>` in articles (demos included) and sidebar groups now draw the Lucide chevron, turning down when open, in forced colours too. A site that sets its own `list-style` on a `<summary>` should remove it, or both markers show.
- **Docs kit arrow buttons:** a little less space before the arrow in "Play" and "Get started".
- **Waterfall in forced colours:** the space reserved for durations was painted as a solid block over the last label.
- **API filter and old anchors:** following a link to an anchor written above a heading (`<span id>`) now clears a filter that hides that section.
- **Hidden axis labels in forced colours:** inner labels that did not fit were painted back over each other, in Waterfall and OverlapFinder axes.
- **Select in forced colours:** the chevron disappeared.
- **Search inputs:** `Input type="search"` draws the Lucide x in place of the browser's clear button.

### Icons in place of characters

Arrows, keys and other characters drawn as icons are now Lucide SVGs.

- **Library:** Stat's direction arrows, the CommandPalette footer keys (now named Up, Down and Enter), ImpactPreview's fold mark and Pagination's ellipsis. Their `textContent` no longer holds a character, so a test that matched one needs updating.
- **New icons:** `IconArrowLeft`, `IconArrowRight`, `IconArrowUpRight`, `IconArrowLeftRight`, `IconArrowBigUp`, `IconCornerDownLeft`, `IconCommand`, `IconInfo`, `IconTriangleAlert`, `IconPencil`, `IconFolder`, `IconTrash`, and a `label` prop on every `Icon*`.
- **Redrawn to current Lucide:** `IconLink`, `IconCalendar`, `IconCopy`, `IconMoon` and `IconBookmark`. `IconSearch` moves by a fraction of a pixel.
- **Same drawing, one source:** Banner, Toast, Pagination, Breadcrumb, Stepper and Checkbox now draw their icons from the shared Lucide paths. Banner and Toast success, and Checkbox's tick, shift very slightly.
- **Docs kit:** `@f0rbit/ui/landing/Icon.astro` for Astro and MDX (`attach` keeps it with the word before), icons in the landing blocks, footer, header link, previous/next links and search key, and `@f0rbit/ui/starlight/check-glyphs`.
- **Changed:** `arrow()` from `@f0rbit/ui/landing/href` now returns an icon name (`"arrow-down"`, `"arrow-up-right"`, `"arrow-right"`) instead of a character.

## 1.5.0

A docs kit for Astro sites, a query row for CommandPalette and five additions for log and trace views. No breaking changes.

### Added

- **Docs kit:** `@f0rbit/ui/starlight` is a Starlight plugin with the site frame, a page jump palette, a build-time link check, a filterable API table and a type check for code samples. `@f0rbit/ui/landing/*` has landing page blocks and `@f0rbit/ui/styles/docs-kit` the shared look. Its peers are optional. **The starlight and landing entry points may change in minor releases until Starlight reaches 1.0.**
- **CommandPalette `queryAction`** (+ `CommandPaletteQueryAction`): one last row built from the typed text, such as "Search the docs for …". With no matches, Enter runs it. Choosing it closes the palette, then calls `queryAction.onRun` with the text instead of `onRun`. A palette without it looks and marks up as before. A single unbroken word too long for a row now wraps instead of scrolling the list sideways.
- **LogViewer line selection:** `selected` and `onSelectedChange` make each line a toggle button, identified by `LogLine.id`, with one tab stop and arrow, Home, End and page keys. Selecting a line, or moving off the last one, releases follow. A following viewer also holds still while a line is pressed, so a click on a live tail lands. A selected line that is filtered out stays selected.
- **Waterfall `selectionFollowsFocus`:** keys that move focus to another row also select it.
- **Waterfall `labelHeader`** replaces the "span" column header.
- **DiffView `lineNumbers={false}`** drops the number columns and keeps the screen-reader prefixes.
- **JsonTree `wrap`:** long keys and primitive values wrap instead of being cut off.

Without these new props, the components they belong to look and mark up as before.

### Fixed

- **CommandPalette** no longer reopens straight away when Enter runs a command in a palette opened from a button.
- **Empty Waterfall and DataTable:** an empty one no longer breaks hydration of the content after it.
- **Focus rings in WebKit:** arrow and other movement keys could move focus with no visible ring after a click. Accordion, Calendar, CalendarHeatmap, DataTable, Dropdown and ContextMenu menus, NavList, SegmentedControl, Tabs, Toolbar, Tree, JsonTree and Waterfall now ask for one.

### Notes

- The docs kit is tested in Chromium and WebKit, not yet in Firefox.
- The package no longer ships its own test files under `src/`.

## 1.4.2

CommentThread gains permalinks and whole-comment collapse, and CommandPalette rows gain a second line. No breaking changes.

### Added

- **CommentThread permalinks:** `CommentTime` takes an optional `href`, which makes the time a link. Its accessible name is the time and the author ("2h ago, comment by Theo West"), and `text.permalink` changes it.
- **CommentThread `collapse="comment"`** (+ `CommentCollapse`) moves the toggle into the byline, with the number of replies, and closes the body as well as the replies. A comment without replies gets a chevron-only toggle, and "Continue thread" reopens the reply it leads to. New strings: `text.replyCount`, `text.repliesToDeleted`, `text.toggleComment` and `text.permalink`. The default, `"replies"`, looks and marks up as before. On touch, the permalink and the toggle do not extend downward into the body, and a chevron-only toggle's tap area is narrower than `--tap-target`.
- **CommandPalette `description`:** a second, smaller line under a command's label, cut off with an ellipsis. The row is named by its label and described by the description, then the shortcut. The default `rank` also matches the description.

### Fixed

- **Open panels follow their trigger:** when the layout shifted without a scroll or resize, such as CommentThread comments reordering under an open More menu, the panel stayed where it was. Dropdown, Popover, Combobox, MultiSelect, DatePicker, ContextMenu, Tooltip and HoverCard panels now move with their trigger, and keep their last position if the trigger is removed or hidden. In browsers without `Element.moveBefore`, a reorder also closed the panel while the component still counted it as open; it now reopens, with focus.
- **CommandPalette keeps the highlighted row in view:** arrowing past the visible rows now scrolls the list, not the page. A changed query, and new `commands`, `rank` or `order` while open, move the list along with the highlight, which returns to the first row as before.
- **A panel whose trigger leaves the screen keeps focus:** Dropdown and Popover panels hidden this way were hidden with `visibility`, which dropped focus to `<body>`, and Escape then no longer closed a Dropdown. They are now transparent and ignore the pointer, so focus stays and Escape closes them. DatePicker, Tooltip and HoverCard panels are hidden the same way.

## 1.4.0

One new component: **CommentThread** for blog comments and booking conversations. No breaking changes.

### Added

- **`CommentThread`** (+ `CommentThreadProps`, `CommentThreadText`, `CommentItem`, `LiveComment`, `DeletedComment`, `CommentRole`, `CommentTime`, `CommentAction`, `CommentRow`) draws nested `items` with Tree's guide lines and a compact byline, with `renderBody` drawing each body. `onReply` and `onComment` open a reply box in place; a send that fails keeps the draft and offers Retry, and `errorMessage` sets the message. `onDelete` confirms first, on comments marked `canDelete`, and a deleted parent keeps its replies. `actions` adds More menu entries that can open the reply box with quoted text. `collapsed`, `defaultCollapsed` and `onCollapsedChange` control branches, and `text` overrides the strings. In a container up to 420px wide, replies past two indents open through "Continue thread" and each says who it answers. Without JavaScript every comment is shown, and a narrow container indents as a wide one does.
- **`buildComments`** turns flat rows with `parentId` into the tree, and keeps the replies of a missing parent under a "Comment deleted" entry.

### Fixed

- **Stacked Modals:** with an AlertDialog, `confirmDialog()` or a second Modal open over a Modal, Escape closed both (losing anything typed in the outer one) and Tab stuck on the top dialog's first button. Only the topmost open Modal now handles Escape and the focus trap, and closing a Modal underneath another leaves focus in the top one.

### Notes

- **The look is the owner's choice** (2026-12-26): guide lines with a compact byline and no avatar, the reply box under the comment being answered, and "Continue thread" on narrow containers. An opened section is marked off by a line above and below, a second "Back to thread" and "Replying to" on each reply in it.
- **Tree is unchanged.** CommentThread reuses its guide line classes; Tree's API, markup and CSS are the same, and it remains the choice for a read-only outline.
- **Give it a width in shrink-to-fit parents.** CommentThread measures its own width, so in a flex row, `width: fit-content` or a centred column it needs `flex: 1; min-width: 0` or `width: 100%`.

## 1.3.0

Five new components: **OverlapFinder** for shared working time across time zones, **ImpactPreview** for who gains and loses access, **SettingTrace** for where a setting's value comes from, **OtpInput** for one-time codes and **HoverCard** for rich link previews. AlertDialog gains a body and focus hooks, and Modal Patterns gains a "Confirm with a code" recipe built from three of them. No breaking changes.

### Added

- **`OverlapFinder`** (+ `OverlapFinderProps`, `OverlapFinderText`, `OverlapLane`, `OverlapBusy`) draws one shared rail for `lanes` over a `range` and sizes the default proposal from `duration`. `proposal` and `defaultProposal` set the slot (`null` = none, otherwise the first shared window that fits). `tickStep`, `axisOffsetMinutes`, `axisLabel` and `locale` shape the axis, `text` overrides the strings and `actions` fills the footer. Its screen-reader text reads a range ending at local midnight as `24:00` (matching the axis' "24" tick), and in-bar local-hour labels skip busy time. It is display-only and built on the time-axis helpers.
- **`IconMoon`** joins the `Icon*` set.
- **`ImpactPreview`** (+ `ImpactPreviewProps`, `ImpactPreviewText`, `ImpactMember`, `ImpactSummary`) lists `removed` members first, then the first `addedVisible` (default 4) of `added`, and folds the rest and `unchanged` (named by `unchangedSummary`) into disclosure rows. It reuses DiffView's `.diff-surface` and `.diff-line-*` classes, so the tones match.
- **`SettingTrace`** (+ `SettingTraceProps`, `SettingTraceText`) shows `layers`, most general first, as a quiet table: the source layer is tinted, earlier values are struck through and the effective value closes the table. `settingKey`, `format` and `text` customise it. `traceOf` and `templateParts` are public, with the `SettingLayer`, `SettingLayerSet`, `SettingLayerInherit`, `SettingLayers`, `SettingStatus`, `Trace`, `TraceRow` and `TemplatePart` types. `layers` is a tuple whose first entry must be set.
- **`OtpInput`** (+ `OtpInputProps`, `OtpCharset`) is a code field drawn as joined slot groups over one real input. `groups` (default `[3, 3]`) sets layout and length, `value`/`defaultValue`/`onValueChange` control it and `onComplete` fires each time an edit reaches full length. `charset` is `"numeric"` (default) or `"alphanumeric"`, `label` is the accessible name and a visible caption unless `hideLabel`, and `error` sets `aria-invalid`. Paste is sanitised by the component, and a controlled value always wins: if the parent ignores an edit, the input snaps back to the parent's value.
- **`HoverCard`** (+ `HoverCardProps`) describes its trigger with a one-line, non-interactive `content` card pinned to the trigger (`side`, `align`). It opens after `openDelay` (default 500 ms) and closes after `closeDelay` (default 300 ms), opens at once on keyboard focus and closes on Escape. `schedule` injects the timers. On touch, the first tap opens the card and the second follows the link.
- **AlertDialog body and focus hooks:** `children` renders between the description and the error region, `confirmDisabled` disables Confirm, `initialFocus` chooses where focus lands on open (default: Cancel) and `retryFocus` chooses the focus target after a failed attempt (default: Confirm). While `children` is passed, Enter in a single-line text input inside it runs the Confirm path, honouring pending and `confirmDisabled`.
- **Recipe:** [Confirm with a code](https://f0rbit.github.io/ui/patterns/modals/#confirm-with-a-code) on the Modal Patterns page composes ImpactPreview, an AlertDialog with an OtpInput in `children` and an apply step. Focus starts in the code field, Verify waits for a full code and a wrong code returns focus to the field with its error text linked by `aria-describedby`. The AlertDialog page links to it from "When confirm fails".

### Notes

- **Tooltip and HoverCard share one hover/focus/Escape core** (`hover-panel.ts`, internal). Tooltip's behaviour is unchanged: it keeps its 1.0 flags and its tests.
- **OtpInput's error edge is decorative** (owner decision Q6, 2026-12-19): every slot edge uses `--error-border` at about 1.5:1, unlike the `--error-fg` edge of Input and NumberInput. The error is `aria-invalid` plus visible message text linked by `aria-describedby` (or a `role="alert"` region), so always pair `error` with message text. No contrast pair is documented for the edge and no threshold is lowered.
- **HoverCard touch is tap-twice** (owner decisions Q2 and Q9, 2026-12-19): the first finger tap opens the card and is not a navigation, and the second tap follows the link. Two activations are accepted. Keyboard, assistive-technology, mouse and pen clicks are never intercepted.
- **Pending manual check:** HoverCard's touch behaviour and OtpInput's iOS paste and SMS autofill still need a manual VoiceOver/TalkBack run on a real phone; headless checks cannot cover them.

## 1.2.0

Three new data views: **Waterfall** for span timings, **DiffView** for line changes and **CalendarHeatmap** for daily counts. The time-axis helpers are public, and `.scroll-fade` adds an optional cue to native scrollers. No breaking changes.

### Added

- **Time-axis helpers:** `axisPercent` and `spanPercent` position points and clip spans to a `TimeRange`. `durationTicks` and `clockTicks` return `AxisTick` lists. `formatDuration`, `formatClock`, `dayShift` and `zoneOffsetMinutes` handle elapsed time, clock labels, day boundaries and explicit time zones. `ClockStepMinutes` types the clock interval.
- **`Waterfall`** renders nested `spans` as a keyboard-navigable treegrid. Set `range` to zoom, `marks` for reference lines, `columns` for extra cells and `formatTime` for labels. `expanded`/`onExpandedChange` and `selected`/`onSelectedChange` control expansion and selection. `virtual: { height, rowHeight }` windows fixed-height rows.
- **`DiffView`** accepts a unified `patch` or `before` and `after` strings. `mode` defaults to `"unified"`; `"split"` pairs changes side by side. `context` controls folding, and `copy` and `clipboard` configure copying. `parseUnifiedDiff`, `diffLines` and `collapseContext` are public. Reuse `.diff-surface`, `.diff-line-added`, `.diff-line-removed` and `.diff-line-fold` for the same surface and line colours.
- **`CalendarHeatmap`** maps `values` from `start` through `end` to a keyboard-navigable grid with a hover and focus readout. `weekStartsOn`, `thresholds`, `formatValue` and `onSelect` customise it. The model helpers are `heatmapWeeks`, `isOutsideRange`, `levelOf` and `quantileThresholds`. The top level (`--accent` on `--bg`) is checked at 3:1 in both themes.
- **`.scroll-fade`** fades only the edges with more content above or below. Set `--scroll-fade-size` to override the default `1rem`. Browsers without scroll-driven animations, forced colours and reduced transparency all get the unmasked scroller.

### Fixed

- Waterfall keeps row headers as table cells with an inner flex layout, so labels and timing lanes align. A reserved end margin keeps durations visible even at the right edge of a zoomed range. Narrow layouts hide intermediate tick labels without losing their marks.
- Waterfall keeps one tab stop in view after virtual scrolling, recognises an empty string as a parent ID and restores row focus after a disclosure click. Timing cells retain their `gridcell` role and expose the tone through `aria-description`. `axisPercent` returns exactly 0 and 100 at the ends of a non-empty range.
- DiffView pairs removed and added lines by position within each change in split mode. The Myers algorithm saves only the active diagonal band at each step to reduce trace memory. A performance test checks that `diffLines` processes two 5,000-line files with scattered edits in under 100 ms.
- DiffView keeps screen-reader prefixes inside its scroller so a split diff no longer widens the page at 390px. Added and removed line numbers use their tone foregrounds for contrast on dark washes. Expanding a fold keeps focus on its disclosure button.
- CalendarHeatmap uses floor-based quantiles of non-zero counts so the lowest non-empty level remains reachable. The scroller leaves room for the focus ring at the grid edges.

### Notes

- Tree and Waterfall share the visible-row traversal extracted into `tree-flatten.ts`. Tree's API and behaviour are unchanged.

## 1.1.0

The Tier 3 data-tooling release: DataTable gains **sorting, row selection and virtual rows**, and two new devtool components join the set — **JsonTree** (an interactive JSON viewer) and **LogViewer** (a virtualised log tail). Tree learns `label`/`itemLabel`, five `Icon*` glyphs are added, native scrollbars follow the theme, and the async Combobox takes an injectable `schedule`. Everything is additive — no breaking changes and no union members changed.

### Added

- **DataTable sorting:** `sortable`/`sortValue` on a column render a full-cell sort button in the header (the button's accessible name is the header text) with the `aria-sort` cycle ascending → descending → ascending, driven by `IconArrowUp`/`IconArrowDown` (the active one darkens). `sort`/`defaultSort`/`onSortChange` control it; `manualSort` renders rows as given while headers still show the state and fire `onSortChange`. Sorting is stable, puts nulls last, and collates with `Intl.Collator("en", { numeric: true })` so server and client agree — no hydration drift.
- **DataTable row selection:** `selectable` adds a select column of full-cell checkboxes, revealed by row hover, focus-within or once anything is selected (under `(hover: none)` only the header select-all box is always visible). `selected`/`defaultSelected`/`onSelectedChange` control the key list, `rowLabel` names each checkbox ("Select {rowLabel}"), `isRowSelectable` excludes rows from select-all, and a `role="status"` count line announces one text change per user action — its strings are overridden by `selectionText`.
- **DataTable virtual rows:** `virtual: { height, rowHeight, overscan }` renders a window in a sticky-header scroller at fixed `rowHeight` (`--data-table-row-height`), with `aria-rowcount`/`aria-rowindex` and roving arrow keys on clickable rows (End jumps to the last row via scroll-to-reveal). The window maths lives in `virtual-window.ts`, shared with LogViewer.
- **`JsonTree`** (+ `JsonValue`, `JsonTreeProps`): a collapsible JSON viewer on Tree semantics. Ids are RFC 6901 pointers (`~0`/`~1` escaped), large arrays chunk into `/items#0-99` range rows, every container carries a budgeted single-line preview (60 characters, `aria-hidden`), primitive values are type-coloured, and copy value/copy path actions go through an injectable `clipboard`. `label` names the tree, `defaultExpandDepth` pre-expands, `expanded`/`onExpandedChange` control it, and a swapped `value` keeps the expanded ids that still exist.
- **`LogViewer`** (+ `LogLine`, `LogLevel`, `LogViewerProps`): a virtualised log viewport on `--code-bg` — line-number gutter, the level as a tone-coloured word (no badge, no row wash), case-insensitive `<mark>` substring highlighting and an `empty` slot. Follow-to-bottom tracks appended lines (`follow`/`defaultFollow`/`onFollowChange`); while unfollowed, a "{n} new lines" pill jumps back to the newest line. `announce` opts into `role="log"`.
- **Tree `label`/`itemLabel`:** `aria-label` on the `role="tree"` root and on each `role="treeitem"` (`itemLabel(node, depth)`, so a parent's name need not fold in its descendants' text) — the hook JsonTree's labels are built on. Absent → no attribute, today's markup.
- Icons: `IconArrowUp`, `IconArrowDown`, `IconCopy`, `IconCheck` and `IconLink` join the `Icon*` set (CodeBlock's copy button uses `IconCopy`/`IconCheck`; JsonTree's copy-path button uses `IconLink`).
- **Tree `onRowKey(rowId, event) => boolean`:** a row keyboard hook, called after the interactive-descendant guard (keys from a link, button or input inside the row never reach it) with the row's `data-tree-id`. Return `true` to consume the key and the tree skips its own navigation. JsonTree uses it for keyboard copy.
- **JsonTree keyboard copy:** on a focused row, `c` copies the value and `Shift+C` copies the path through the same `clipboard` as the row buttons, which flash the check icon.
- **DataTable card-mode toolbar:** in the narrow-container card layout a table with `selectable` or any `sortable` column keeps its header as a visible toolbar (`table[data-card-toolbar]`), so sort buttons and select-all stay reachable. Card rows place the select checkbox at the card's top-right and paint the selected tint on the whole card.
- **DataTable scroll-region semantics:** a virtual table without `onRowClick` gets `role="region"`, `aria-label` (`label`, else "Table rows") and `tabindex="0"` on its scroller, so it is keyboard-scrollable.
- **Combobox `schedule`:** an injectable debounce scheduler (`(run, ms) => () => cancel`, default `setTimeout`) on the async modes — tests drive the debounce with a manual queue instead of real timers. Landed on main after 1.0.0.

### Fixed

- Tree row hover keys on the row itself (`.tree-main:hover`) instead of a descendant selector, so hovering a child no longer tints and reveals the actions of every ancestor row; the actions also reveal on keyboard focus. JsonTree's copy actions are absolutely positioned, so at rest they reserve no width and no longer truncate keys on narrow panels.
- The DataTable selection count line has a fixed minimum height (1.875rem), so it no longer shifts the table when the Clear button appears.
- `color-scheme` follows the theme (`light` by default, `dark` under the same selectors as the dark tokens), so a page forced to `data-theme="dark"` on a light OS gets dark UA scrollbars and form chrome.
- Virtual rows render at exactly `rowHeight` (the row separator is an inset shadow inside the box), and virtual scrollers set `overflow-anchor: none` — Chrome's scroll anchoring no longer shifts `scrollTop` by rows on a window swap, and long tables no longer drift ~1px per row.
- A controlled checkbox keeps its committed state: never `preventDefault` the click (the browser restored the pre-click `checked`, so a selected DataTable row showed an empty box); the pre-click value is handed back and the bound `checked` applies the committed answer.
- Tree keyboard works from an empty-string id: JsonTree's root row is the pointer `""`, which the old `if (!id)` truthiness check swallowed.
- Virtual window spacers ignore reduced-motion transitions (`transition-property: none`): reset.css's reduced-motion rule gives every element a 0.01ms `all` transition, so a spacer kept its stale size for a frame and a same-flush `scrollTop` write clamped short — follow-to-bottom silently failed under `prefers-reduced-motion`.
- CodeBlock's copy icons render through the shared `Svg` (`IconCopy`/`IconCheck`); the inline copies are gone.
- The per-test timeout is honoured: bunfig.toml's `[test] timeout` key is silently ignored by bun's parser (oven-sh/bun#7789), so every `bun test` call site (the package.json script, the test-files/gate scripts and CI) passes `--timeout 20000` explicitly.

### Notes

- **Virtual-mode limits** (owner decision Q4): fixed px row heights everywhere — no variable row heights, no line wrap in LogViewer, and no narrow-container card layout in virtual DataTable. The non-virtual DataTable keeps auto row heights and no wrap.
- **Inactive sort arrows are decorative** (owner decision Q8, 2026-12-18): they are drawn at 35% `--fg-faint` (~1.6:1) as the demo showed; sortability is the `<button>` + `aria-sort` + the active `--fg` arrow. No contrast pair is documented for them and no threshold is lowered.

## 1.0.0

The Solid 2 release: a packaged, Tailwind-free, plain-CSS design system for dense, data-heavy Solid apps, now on Solid 2. The component APIs survived the port almost intact — the breaking surface is the Solid 2 JSX rules plus three deliberate API decisions (label rule A, the `ProgressRingTone` removal, `.number-input-box`). New in 1.0 are three APIs built on Solid 2's async-in-graph: Combobox async option sources, AlertDialog retry on a failed Confirm and `toastPromise()`. The step-by-step guide is [Upgrading to 1.0](https://f0rbit.github.io/ui/getting-started/upgrading-to-1/).

### Breaking

- **Solid 2 is required.** Peer dependencies are `solid-js ^2.0.5` + `@solidjs/web ^2.0.5` (was `solid-js ^1.8`). Migrate the app to Solid 2 first — one `solid-js` install cannot serve both: `@solidjs/vite-plugin` 3 (Vite 8/9) for Vite apps, Astro 7 with `@astrojs/solid-js` 8 for Astro, and `jsxImportSource: "@solidjs/web"` in tsconfig.
- **The JSX you forward to our components follows Solid 2's rules:** lowercase `tabindex`; `class` takes a string, an array or an object of flags (`class={["row", { active: isActive() }]}`) and `classList` is a compile error; no `on:`/`use:` namespaces.
- **`aria-expanded` is a string.** The prop type is `"true" | "false"` — a boolean `false` _removes_ the attribute in Solid 2. Pass strings on ARIA attributes you set yourself: `aria-expanded={open() ? "true" : "false"}`. A collapsed trigger needs `"false"` — omitting the attribute means "state unknown", not "collapsed".
- **`label` on NumberInput, Combobox and DatePicker is rule A:** the accessible name _and_ a visible caption, unless `hideLabel`. Drop a wrapping `FormField` (the caption replaces its visible label), or keep FormField for its `error`/`description` and pass `hideLabel` to the field.
- **`ProgressRingTone` is removed.** It was an alias of `ProgressTone`; import `ProgressTone`.
- **`.number-input-box` owns NumberInput's field chrome** (background, border, focus ring — the shared trailing-control recipe). Re-point custom CSS that targeted `.number-input` at the new inner box.
- **Tests need `flush()`.** Solid 2 batches updates per microtask: call `flush()` (from `solid-js`) before reading your own signals, per Solid's own guide.

### Migration

| Area                                                       | 0.5.x                                                                                                  | 1.0.0                                                                                    | What to do                                                                                                                                                                           |
| ---------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Solid                                                      | `solid-js ^1.8`                                                                                        | `solid-js ^2.0.5` + `@solidjs/web ^2.0.5`                                                | Migrate the app to Solid 2 first (Vite: `@solidjs/vite-plugin` 3 on Vite 8/9; Astro: Astro 7 + `@astrojs/solid-js` 8), set `jsxImportSource: "@solidjs/web"`, then bump to `^1.0.0`. |
| Props forwarded to our components                          | Solid 1 JSX: `tabIndex`, `classList`, boolean `aria-*`, `on:`/`use:`                                   | Solid 2 JSX: `tabindex`, `class` arrays/objects, `"true" \| "false"` aria, no namespaces | Fix the compile errors at each call site; the types point at every one.                                                                                                              |
| `aria-expanded` you set yourself                           | Boolean `aria-expanded` worked; omitting the attribute collapsed a trigger                             | `"true" \| "false"` — boolean `false` _removes_ the attribute in Solid 2                 | Pass strings: `aria-expanded={open() ? "true" : "false"}`. A collapsed trigger needs `"false"`, not an omitted attribute.                                                            |
| NumberInput, Combobox, DatePicker `label`                  | Accessible name only; a visible label came from a wrapping `FormField`                                 | Accessible name _and_ a visible caption, unless `hideLabel`                              | Remove the `FormField` wrapper (or keep it and pass `hideLabel`, though that double-labels visually); use `hideLabel` in dense rows and tables.                                      |
| `ProgressRingTone`                                         | Alias of `ProgressTone`                                                                                | Removed                                                                                  | Import `ProgressTone`.                                                                                                                                                               |
| NumberInput custom CSS                                     | Field chrome (background, border, focus ring) on `.number-input`                                       | An inner `.number-input-box` owns the field chrome (the shared trailing-control recipe)  | Re-point custom CSS that targeted `.number-input`'s chrome at `.number-input-box`.                                                                                                   |
| Calendar / DatePicker visible month                        | Ignored external `value` changes                                                                       | Follows `value`                                                                          | Remove any remount/`key` workaround.                                                                                                                                                 |
| AlertDialog / `confirmDialog()` on a rejecting `onConfirm` | Spinner stopped, no message, dialog stayed open; `confirmDialog()` never resolved; unhandled rejection | Inline error (`errorMessage`), Confirm retries, Cancel resolves `false`                  | Remove hand-rolled error toasts or timeouts around `confirmDialog()`; optionally pass `errorMessage`.                                                                                |
| Combobox props type                                        | Sync modes only                                                                                        | Adds async modes (`loadOptions`); sync members gain `loadOptions?: never`                | Nothing for sync use. Exhaustive narrowing over `ComboboxProps` must handle the new members.                                                                                         |
| Testing your app                                           | Synchronous updates after events                                                                       | Microtask-batched                                                                        | `flush()` (from `solid-js`) before asserting, per Solid's own guide.                                                                                                                 |

### Added

- **Combobox async modes** (`loadOptions`): a loader `(query, signal) => Promise<readonly ComboboxOption<T>[]>` gives select and free modes server-side search — debounced (`debounceMs`, default 200), aborted on new input, with in-panel `loadingState` (default "Searching…") and `errorState` (default "Couldn't load results" + a Retry button). The async select's `value` is the whole `ComboboxOption<T>`, not `T` — its label may not be in the current results. Sync members gain `loadOptions?: never` (additive).
- **AlertDialog `errorMessage` and retry:** a rejecting `onConfirm` shows an inline error (`errorMessage` overrides the copy), Confirm becomes a retry, and Cancel still resolves `false`. `confirmDialog()` always settles.
- **`toastPromise()`:** "Saving… → Saved / Couldn't save" for background mutations — one toast that swaps tone when the promise settles.
- **`hideLabel` on Slider and RadioGroup** (their labels stay visible by default; additive).
- **Calendar and DatePicker follow `value`:** the visible month follows an external `value` change — the 0.5.0 limitation is gone.

### Fixes

- `confirmDialog()` no longer hangs when `onConfirm` rejects: the failure surfaces inline, Cancel still resolves `false`, and there is no unhandled rejection (also backported to the v0 line as 0.5.1).
- Textarea hydrates correctly when it follows other components in one island: the server branch rendered `{props.value}` as a child, which shifted every later sibling's hydration key — the value now binds as `textContent` on the server.
- Anchored panels read `align` after the panel mounts: a start-aligned ContextMenu opened end-aligned because the shared overlay core read `align` before the open menu registered it.
- AlertDialog keeps focus inside the dialog around a failed Confirm: the pending attempt parks focus on Cancel and refocuses Confirm once it settles. `onConfirm` also runs untracked, so a signal read inside it no longer re-runs the confirm.
- `toastPromise` keeps its tone icon after settling: the toast icon map no longer shares module-scope JSX between mounts, so each render builds its own copy.
- Combobox's Retry no longer blur-closes the panel: blur ignores a `relatedTarget` inside the open panel, and the panel's mousedown keeps focus on the input.
- Step's `number` and FileDrop's `buttonLabel` are read lazily: both were read at the top of the component body, which fires Solid 2's untracked-read diagnostic when props arrive through a JSX spread. Step now registers its auto number from its indicator (the counter still advances in render order); a regression test renders Step via a props spread.
- Banner icons survive several banners of the same tone (module-level shared JSX nodes were stolen between mounts; the maps are now factories).

### Internal

- The Solid 2 toolchain: one shared JSX compiler (`scripts/solid-compile.ts`, `@solidjs/babel-plugin`) drives the bun test preload, the SSR/hydration runners and the tsup build (`scripts/solid-esbuild-plugin.ts` replaces `tsup-preset-solid`); the `solid` export condition still ships preserved JSX that Vite/Astro consumers compile themselves.
- The test harness: `test/solid.ts` is the facade over render/cleanup/fireEvent (its `fireEvent` flushes), Solid's dev builds are pinned to one instance each, and a diagnostics gate fails any test with a new Solid reactivity finding (`STRICT_READ_UNTRACKED`, `REACTIVE_WRITE_IN_OWNED_SCOPE`, …).
- `test:ssr` and `test:hydration` are separate bun runners with `--only`, `--entry` and `--cases` for scoped runs; the hydration runner gives each case a fresh `_$HY` payload (Solid 2 hydration has no reset hook).
- The docs site is on Astro 7 + Starlight 0.43 + `@astrojs/solid-js` 8, and `bun run typecheck:docs` typechecks the demos (part of the gate).

### Stability

Within 1.x the public API is stable (see the README's Stability section): everything exported from `src/index.tsx`, the documented CSS custom properties and class names, and the `exports` entry points — major for removals, narrowed types, changed defaults, changed roles/ARIA/keyboard behaviour or a raised Solid peer major; minor for new components, props, union members and tokens; patch for fixes and polish. Not covered: internal markup, internal class names and the precompiled `dist/*.js` helper ABI across Solid 2.0.x patches.

### The v0 line

0.5.x keeps a fixes-only line: `npm install @f0rbit/ui@v0-latest` gets security and correctness fixes from the `v0` branch — no features, no new components. It sunsets on 2027-03-17 (three months after 1.0.0) or when the known consumers have moved to 1.x, whichever comes first; the exact date lives in the README.

## 0.5.0

Fifteen new controls for dense data/devtool UIs — `Separator`, `Progress`/`Meter`, `RadioGroup`, `Slider`, `Accordion`, `AlertDialog` + `confirmDialog()`, `Combobox` (select + free), `Calendar`/`DatePicker`, `NumberInput`, `FileDrop`, `ContextMenu`, `Toolbar` and `Splitter` — plus `Modal` side sheets, a rich-row `Tree` (#38) and one shared overlay core (`overlay.ts`) that places every anchored panel and holds its Escape, which fixes MultiSelect's Escape-inside-a-Modal bug. The breaking surface is small and behavioural: `ModalPlacement` widens, MultiSelect's open menu joins the top layer (the change 0.4.0 made to Popover/Dropdown), and Tree's children nest in a `role="group"` (#38).

### Breaking

- **`ModalPlacement` widens.** `placement` accepts `"center" | "sheet" | "full"` as before and now also `"start" | "end"` — full-height side sheets on the logical inline edges (there is no separate `Drawer` export; this is the drawer). Runtime behaviour is unchanged for the existing values, so the break is type-level only: an exhaustive `switch` over `ModalPlacement` (with a `never` default) stops compiling until it handles the new members.
- **MultiSelect's open menu renders in the top layer.** Same change as 0.4.0's Popover/Dropdown: the open `.multi-select-menu` is placed by JS (`popover="manual"` set imperatively on open), so overrides of `top`/`left`/`right`/`margin`/`max-height` on `.multi-select-menu` stop applying while it is open and `--z-dropdown` no longer applies. MultiSelect also stops reacting to keys pressed outside it (that was a bug): Escape only closes the menu when the key originates inside the MultiSelect, and outside-close listens to `pointerdown` instead of `click`. Props are unchanged.
- **Tree's child rows nest in a `role="group"` element within their parent treeitem** (#38), instead of being sibling rows. Props are unchanged and the file-tree look stays pixel-identical. Consumer CSS or tests that rely on flat sibling `.tree-node`s break, a treeitem's accessible name now includes its descendants' labels, and `.tree { line-height: 0 }` no longer reaches custom row content (it is scoped to the guide rails). Use the new `--tree-indent` / `--tree-row-height` hooks for indent and row height.

### Migration

| Area                    | 0.4.x                                                                                                                                                                               | 0.5.0                                                                                                                              | What to do                                                                                                                                                                                               |
| ----------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `ModalPlacement` switch | `"center" \| "sheet" \| "full"`                                                                                                                                                     | Also `"start" \| "end"` side sheets                                                                                                | Add the new members to exhaustive switches (compile error at every site until then); delete any hand-rolled drawer built on `Modal`                                                                      |
| MultiSelect open menu   | `position: absolute` in the wrapper: `top/left/right/margin/max-height` overrides applied, `--z-dropdown` stacked, any Escape on the page closed the menu, outside-close on `click` | Top layer, placed by JS: those CSS overrides don't apply while open, keys from outside are ignored, outside-close is `pointerdown` | Delete layout-derived CSS on `.multi-select-menu`; use the `layout` prop and the `--anchor-*` hooks instead. Scripts that close the menu with an outside Escape must press Escape inside the MultiSelect |
| Tree children (#38)     | Child rows were flat siblings of their parent row; `.tree { line-height: 0 }` reached custom content                                                                                | Children nest in a `role="group"` inside the parent treeitem; `line-height: 0` is scoped to the guide rails                        | Update CSS selectors and tests that expect flat sibling rows; set `--tree-indent`/`--tree-row-height` for indent/row height; give custom row content its own line-height                                 |

### Added

- `Separator` (+ `SeparatorHorizontalProps`, `SeparatorVerticalProps`): a `--border` hairline, decorative by default (`role="none"` + `aria-hidden`); `decorative={false}` renders `role="separator"` with `aria-orientation`, and a horizontal separator can carry a centred label (`<Separator>or</Separator>`).
- `Progress` and `Meter` (+ `ProgressProps`, `ProgressTone`, `MeterProps`, `MeterTone`): a 6px bar with the label + value row above the track. Indeterminate `Progress` is striped and stops moving under reduced motion; `Meter` shares the look with the tone derived from the HTML meter algorithm (optimum success, adjacent warning, far error). No `size` prop. Both tracks are `--border`, never `--bg-alt` (invisible on `--bg` in light mode). `ProgressRingTone` becomes an alias of `ProgressTone` (identical union).
- `RadioGroup` (+ `RadioOption`): native fieldset/legend/radios, generic over string values, with per-option `description`/`disabled` and vertical/horizontal layouts. The browser provides arrow-key roving selection and form participation.
- `Slider` (+ `clampRange`, `SliderSingleProps`, `SliderRangeProps`): a native range input — 14px ring thumb on a 4px track. `range` makes the value a `[start, end]` tuple with a `minGap`; `formatValue` feeds each thumb's `aria-valuetext` and is shown right-aligned in a label row above the track (a range shows the formatted pair).
- `Accordion` / `AccordionItem` (+ `AccordionProps`, `AccordionSingleProps`, `AccordionMultipleProps`, `AccordionItemProps`, `AccordionHeadingLevel`): single/multiple disclosure groups built on a controlled `Collapsible`; ArrowUp/Down/Home/End move between triggers, skipping disabled items. `Collapsible` gains `headingLevel` (wrap the trigger in an `<h2>`–`<h6>`; markup changes only when passed) and `disabled` (+ `CollapsibleHeadingLevel`).
- `AlertDialog`, `AlertDialogHost` and `confirmDialog()` (+ `AlertDialogProps`, `AlertDialogTone`, `ConfirmDialogOptions`): an imperative confirm dialog mirroring `toast()`/`Toaster` — `await confirmDialog({ title, description })` anywhere, one `<AlertDialogHost />` near the root. The scrim never dismisses it and there is no ×; focus lands on Cancel on open so Enter takes the safe path; `tone="destructive"` renders the confirm as `variant="secondary" tone="error"`; a promise returned from `onConfirm` shows a loading state. Both `confirmDialog()` and `<AlertDialogHost />` no-op (resolve `false`) on the server.
- `Modal placement="start" | "end"` and `dismissOnScrim`: full-height side sheets on the logical inline edges, capped at `min(28rem, 100vw)`; `dismissOnScrim={false}` for must-answer dialogs (`AlertDialog` sets it automatically).
- `Combobox` (+ `ComboboxProps`, `ComboboxOption`, `ComboboxSelectProps`, `ComboboxFreeProps`): one component with a `mode` discriminant that changes the value's type. `"select"`: `value: T | null`, the first enabled match is auto-highlighted, blur reverts the text to the selected label, optional `clearable` × button (inside the field, no width jump when it appears) and `emptyState`. `"free"`: the text is the value (`string`), nothing is auto-highlighted (so Enter keeps what was typed), blur and Escape never rewrite the text, `onCommit` fires on Enter with no suggestion highlighted, and no matches closes the panel. Both render the APG list-autocomplete markup (`aria-autocomplete="list"`, `aria-activedescendant`) and rank with `rank.ts`, the same `rank?: (query, option) => number | null` contract as `CommandPalette`. Multi-value stays with `MultiSelect`.
- `ContextMenu` (+ `ContextMenuProps`): right-click, the ContextMenu key or Shift+F10 opens a `DropdownMenu` at the pointer (virtual pointer anchor on the shared overlay core); the same menu/menuitem keyboard model as `Dropdown`; focus returns to the opening element; Escape in a Modal closes only the menu.
- `Calendar` and `DatePicker` (+ `IsoDate`, `ParsedIsoDate` and the helpers `addDays`, `addMonths`, `compareIso`, `daysInMonth`, `formatIsoDate`, `monthWeeks`, `parseIsoDate`, `todayIso`, `weekdayOf`): dates are `YYYY-MM-DD` strings; all date maths lives in `calendar-date.ts` on UTC-midnight Dates, and `today` is injected via prop, never read from the clock. `Calendar` is a `role="grid"` with roving focus (arrows ±1/±7, PageUp/PageDown ±month, Shift+PageUp/Down ±year, Home/End week bounds, disabled days skipped) and shows only the month's own weeks (4–6 rows of 32px cells). `DatePicker` is a full-width field (block-level, `YYYY-MM-DD` placeholder) with the calendar trigger inside it as a full-height end button, opening the panel anchored to the field's start edge. Known limitation: an external `value` change doesn't move the visible month.
- `NumberInput` (+ `NumberInputProps`): a numeric spinbutton field with a trailing −/+ pair; arrows, PageUp/Down and Home/End step, blur or Enter commits with clamp and snap, `format`/`parse` are overridable, and `null` is the empty value.
- `FileDrop` (+ `partitionFiles`, `FileRejection`): a compact choose-files row (inline button + hint) that boxes itself only while a file is dragged over it, with `accept`, size and count validation; the dragging hint is announced through `aria-live`.
- `Toolbar` / `ToolbarSeparator` (+ `ToolbarProps`, `ToolbarOrientation`, `ToolbarSeparatorProps`): a labelled single-tab-stop roving group over its buttons (arrows wrap and skip disabled, Home/End jump; a horizontal toolbar ignores Up/Down so a Dropdown trigger still opens on ArrowDown; keys typed in text inputs are left alone), with `ToolbarSeparator` between button runs.
- `Splitter` (+ `splitFromPointer`, `clampSplit`, `SplitterOrientation`): two resizable panes around a 6px `--bg-alt` gutter bar whose edges turn `--focus` when active; pointer drag plus full keyboard support (arrows ±2%, Shift ±10%, Home/End, Enter collapses/restores). The root fills its parent's block size (`block-size: 100%`), so the gutter spans the frame it sits in — give that frame a height.
- Icons: `IconMinus`, `IconPlus`, `IconChevronLeft`, `IconChevronRight` and `IconCalendar` join the `Icon*` set.
- `Tree` rich rows (#38): leaf rows reserve the chevron's width so siblings align; `renderBody` renders a block zone under the row's header (aligned to the content column) for rich/tall rows like threaded discussions, and `renderNode` gains a third `state` argument (`expanded`, `toggle()`, `childCount`, reactive). The `--tree-indent` / `--tree-row-height` custom properties drive indent and row height, keyboard focus ignores interactive descendants, and the guide rails now span the full row height with the elbow pinned to the header line.

### Internal

- `overlay.ts`: one shared overlay core (`useAnchoredPanel`) places every anchored panel — Popover, Dropdown, MultiSelect, Combobox, DatePicker, ContextMenu — and each holds Escape with a native listener on its own wrapper, stopping propagation only when it actually closed something. `anchorPanel` accepts any `{ getBoundingClientRect }` target (the virtual pointer anchor behind ContextMenu).
- `anchor.ts`: `place()` gains `flip` (set `false` to keep clamping without flipping) and `anchorPanel` gains `keepSide` (lock the side resolved at open, for panels whose height changes while open — DatePicker's 4–6-row months).
- Dropdown's menu core is extracted so `ContextMenu` reuses the same `DropdownMenu`/`DropdownItem`/`DropdownDivider` content — no API or markup change. Popover, Dropdown, MultiSelect and CommandPalette now sit on `overlay.ts`/`rank.ts` with no API change.

### Fixes

- Escape inside a MultiSelect that lives inside a Modal closed both the menu and the dialog. The menu now holds Escape on its own wrapper (stopping propagation only when it closed the menu); the Modal's document-level listener still owns the second press — fixed by the shared overlay core, the same recipe 0.4.0 gave Popover and Dropdown.

### Tests

- New `docs:shots` checks, every one in both themes. Overlays and dialogs: `multi-select-clip`, `multi-select-in-modal`, `modal-side-end`, `modal-side-start`, `modal-end-390`, `alert-dialog-initial-focus`, `alert-dialog-escape`, `alert-dialog-queue`, `combobox-clip`, `combobox-in-modal`, `date-picker-flip`, `date-picker-paging-keeps-side`, `date-picker-in-modal`, `context-menu-at-pointer` and `context-menu-in-modal`. Display and form controls: `separator-hairline`, `progress-stripes`, `progress-label-above`, `radio-group-touch`, `tap-no-steal-radio-group`, `slider-box-height`, `slider-range-thumbs`, `accordion-heading`, `calendar-cells`, `calendar-rows`, `calendar-390`, `number-input-steppers`, `number-input-tap-no-steal`, `file-drop-dragging`, `file-drop-focus`, `file-drop-no-window-reveal`, `toolbar-roving` and `tap-no-steal-toolbar`. Layout and trees: `splitter-gutter`, `splitter-drag`, `splitter-touch`, `tree-file-unchanged`, `tree-thread-rails-continuous` and `tree-sibling-align`. Field recipe: `field-trailing-inside-date-picker`, `field-trailing-inside-combobox` and `field-trailing-inside-number-input`.
- Design-review checks: `tree-sibling-align`, `field-trailing-inside-date-picker`, `field-trailing-inside-combobox` and `field-trailing-inside-number-input`; `docs:shots --keep-going` reports every failing check instead of stopping at the first crash, and `bun run typecheck:files <paths…>` typechecks just those paths.
- New interaction shots: `modal__end-open`, `alert-dialog__open`, `date-picker__open`, `context-menu__open` and `tooltip__hover`.
- Reruns against the shared core: `dropdown-flip`, `dropdown-in-modal`, `row-states-multiselect` and `tree-long-rows-390` (unchanged recipes).
- Harness: SSR and hydration cases for every new export (`Separator`, `Progress`, `Meter`, `RadioGroup`, `Slider` single + range, `Accordion`, a closed `AlertDialog` + `AlertDialogHost`, `Combobox`, `ContextMenu`, `Calendar`, `DatePicker`, `NumberInput`, `FileDrop`, `Toolbar`, `ToolbarSeparator`, `Splitter`, `Tree renderBody`), hydration checks for the native inputs (`RadioGroup`, `Slider`, `NumberInput`, `DatePicker` bind `checked`/`value` as properties), and contrast pairs for the Progress fills, the Calendar today ring and the Splitter gutter focus edges.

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

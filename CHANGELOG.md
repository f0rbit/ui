# Changelog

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

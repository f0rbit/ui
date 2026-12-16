# Phase 1 — registration + docs-shots handoff (wave A: U1–U8, U12)

Collected verbatim-in-substance from each coder's report. U9 (Combobox) is still in flight; its block arrives later.

Hotspot owners: **U10** applies sections marked `index.tsx`, `ssr-cases`, `ssr.ts`, `hydration-cases`, `components.ts`, `_base.css`, `contrast`, `custom.css`, plus the five icons from task 1.10. **U11** writes every `docs-shots` spec into `scripts/docs-shots.ts`.

---

## U1 rank.ts — nothing to register (internal module).

## U2 overlay.ts / Popover / Dropdown / MultiSelect

**docs-shots**
- `multi-select-clip` — MultiSelect demo page, viewport 390×600. MultiSelect inside a container with `overflow: hidden` + a `transform` ancestor; open the menu; assert the panel rect escapes the clipping ancestor's rect (top-layer path). Fail: any part of the panel clipped.
- `multi-select-in-modal` — a modal containing a searchable MultiSelect: open modal → open menu (search focused) → Escape once: menu closed, dialog still open; Escape again: dialog closed. Fail: dialog closes on the first Escape. (Needs a demo hook — add one to the MultiSelect demo if absent; U11 owns only docs-shots.ts, so U10 adds the demo section if needed.)
- Rerun existing `row-states-multiselect` (unchanged recipe).

**CHANGELOG (breaking)**: MultiSelect open menu renders in the top layer — CSS overrides of `top/left/right/margin/max-height` on `.multi-select-menu` stop applying while open. Escape now only closes it when the key originates inside the MultiSelect; outside-close listens to `pointerdown` instead of `click`. `anchorPanel`'s trigger widened to `AnchorTarget` (non-breaking). Popover/Dropdown internal only.

## U3 Separator

**index.tsx**
```tsx
export { Separator, type SeparatorProps, type SeparatorHorizontalProps, type SeparatorVerticalProps } from "./components/separator";
```
**ssr-cases**
```tsx
	Separator: () => (
		<div class="stack stack-sm">
			<Separator />
			<Separator orientation="vertical" />
			<Separator decorative={false}>or</Separator>
		</div>
	),
```
**hydration-cases** (case + check)
```tsx
	"Separator (labelled horizontal)": () => (
		<div class="stack stack-sm">
			<Separator>or</Separator>
			<Separator decorative={false} />
		</div>
	),
```
```tsx
	"Separator (labelled horizontal)": (root, phase) => {
		const labelled = root.querySelector(".separator-has-label");
		if (!labelled) return ["missing labelled separator"];
		const failures = [
			phase === "server" || labelled.querySelector(".separator-label") ? "" : "label lost on hydration",
			labelled.querySelector(".separator-label")?.textContent === "or" ? "" : "label text mismatch",
		].filter(Boolean);
		const plain = root.querySelectorAll(".separator")[1];
		if (!plain || plain.getAttribute("role") !== "separator") failures.push("non-decorative role mismatch");
		return failures;
	},
```
(Adapt to the file's actual check signature/helpers and the `.at()` lint rule.)

**components.ts**
```ts
	{
		name: "Separator",
		description: "A horizontal or vertical divider line, decorative by default, with an optional centred label.",
		importStatement: 'import { Separator } from "@f0rbit/ui";',
		props: [
			{ name: "orientation", type: '"horizontal" | "vertical"', default: '"horizontal"', description: "vertical separators stretch to fill their flex container and cannot carry a label" },
			{ name: "decorative", type: "boolean", default: "true", description: 'hidden from assistive tech (aria-hidden, role="none"); false renders role="separator" with aria-orientation' },
			{ name: "children", type: "JSX.Element", description: "centred label text (e.g. \"or\"), horizontal only — a type error on vertical" },
		],
		examples: [
			{ title: "Basic", code: '<Separator />' },
			{ title: "Labelled", code: '<Separator>or</Separator>' },
			{ title: "Vertical", code: '<Separator orientation="vertical" />' },
		],
		accessibilityNotes: [
			"Decorative by default: role=\"none\" + aria-hidden=\"true\", screen readers skip it",
			"decorative={false} renders role=\"separator\" with aria-orientation",
		],
		compositionPatterns: [
			"Between sign-in / sign-up buttons: <Separator>or</Separator>",
			"In flex toolbars between button groups: <Separator orientation=\"vertical\" />",
		],
		commonMistakes: ["Passing children to a vertical separator (compile error) - labels are horizontal-only"],
	},
```
**docs-shots** `separator-hairline` — route `/components/separator/`, desktop, both themes. `.separator-horizontal:not(.separator-has-label)` height `1px`; `.separator-has-label` `::before`/`::after` height `1px` with the same background-color as the bare rule, label font-size `12px`; `.separator-vertical` width `1px`, `align-self: stretch`.

## U4 Progress + Meter

**index.tsx** — replace the existing `ProgressRing` export line with (NO `MeterRegion` alias):
```ts
export { Progress, Meter, type ProgressProps, type ProgressTone, type MeterProps, type MeterTone } from "./components/progress";
export { ProgressRing, type ProgressRingProps, type ProgressRingTone } from "./components/progress-ring";
```
**ssr-cases**
```tsx
	Progress: () => <Progress value={62} max={100} label="deploy" />,
	Meter: () => <Meter value={84} min={0} max={100} low={50} high={80} optimum={80} label="score" />,
```
**hydration-cases**: none.

**components.ts** — insert before `ProgressRing`, in order Progress, Meter:
```ts
	{
		name: "Progress",
		description: "A linear progress bar with a label and value row above a 6px track on --border; striped when indeterminate.",
		importStatement: 'import { Progress } from "@f0rbit/ui";',
		props: [
			{ name: "value", type: "number", description: "Progress, 0..max; mutually exclusive with indeterminate" },
			{ name: "max", type: "number", default: "1", description: "Upper bound" },
			{ name: "indeterminate", type: "true", description: "Striped activity state; omits aria-valuenow. Cannot be combined with value" },
			{ name: "tone", type: '"accent" | "success" | "warning" | "error" | "info" | "neutral"', description: "Fill colour; accent by default" },
			{ name: "label", type: "string", description: "Accessible name, rendered above the bar (required)" },
			{ name: "valueText", type: "string", description: "Value column text; derived \"62 of 100\" / \"62%\" when unset" },
			{ name: "hideLabel", type: "boolean", default: "false", description: "Hide the header row and name the bar via aria-label, for table cells" },
		],
		examples: [
			{ title: "Determinate", code: '<Progress value={62} max={100} label="deploy" />\n<Progress value={0.62} label="uploading" />' },
			{ title: "Indeterminate", code: '<Progress indeterminate label="syncing" />\n<Progress indeterminate label="syncing" valueText="Working…" />' },
		],
		accessibilityNotes: [
			"role=progressbar: aria-valuemin/max/now when determinate, aria-valuenow omitted when indeterminate",
			"hideLabel renders the bar with aria-label instead of the visible header row",
			"Indeterminate stripes stop moving under prefers-reduced-motion but stay painted",
		],
		commonMistakes: [
			"Passing value together with indeterminate - the props are mutually exclusive at the type level",
			"Restyling the track to --bg-alt - the track is --border because --bg-alt is invisible on --bg in light mode",
		],
	},
	{
		name: "Meter",
		description: "A 6px measurement gauge sharing Progress's look; the tone is derived from the HTML meter algorithm.",
		importStatement: 'import { Meter } from "@f0rbit/ui";',
		props: [
			{ name: "value", type: "number", description: "Current value, clamped into [min, max]" },
			{ name: "min", type: "number", default: "0", description: "Lower bound" },
			{ name: "max", type: "number", default: "1", description: "Upper bound" },
			{ name: "low", type: "number", description: "Upper bound of the low region" },
			{ name: "high", type: "number", description: "Lower bound of the high region" },
			{ name: "optimum", type: "number", description: "Optimal value; defaults to the range midpoint" },
			{ name: "label", type: "string", description: "Accessible name, rendered above the bar (required)" },
			{ name: "valueText", type: "string", description: "Value column text; derived \"38 of 50\" when unset" },
			{ name: "hideLabel", type: "boolean", default: "false", description: "Hide the header row and name the bar via aria-label" },
		],
		examples: [{ title: "Regions", code: '<Meter value={84} min={0} max={100} low={50} high={80} optimum={80} label="score" />' }],
		accessibilityNotes: [
			"role=meter with aria-valuenow/valuemin/valuemax",
			"Tone follows the HTML meter algorithm: optimum region success, adjacent warning, far error",
		],
	},
```
**contrast** (`documentedPairs`, UI threshold 3:1):
```ts
	{ name: "progress fill --accent vs --border track", fg: v("--accent"), on: ["--border"], min: UI },
	{ name: "progress fill --success-fg vs --border track", fg: v("--success-fg"), on: ["--border"], min: UI },
	{ name: "progress fill --warning-fg vs --border track", fg: v("--warning-fg"), on: ["--border"], min: UI },
	{ name: "progress fill --error-fg vs --border track", fg: v("--error-fg"), on: ["--border"], min: UI },
	{ name: "progress fill --info-fg vs --border track", fg: v("--info-fg"), on: ["--border"], min: UI },
	{ name: "progress fill --neutral-fg vs --border track", fg: v("--neutral-fg"), on: ["--border"], min: UI },
```
(Adapt to the file's real pair shape. If a pair FAILS, do not lower the threshold — report it.)

**docs-shots**
- `progress-stripes` — `/components/progress/`, `#progress-stripes-demo`, both themes. `.progress-track` height `6px`, background-color == resolved `--border`; first determinate fill in `#progress-label-above-demo` width ≈ 62% of its track; indeterminate fill `background-image` contains `repeating-linear-gradient`; with `reducedMotion: "reduce"` its `animation-name` is `none` while background-image still has the gradient.
- `progress-label-above` — `#progress-label-above-demo`: first `.progress-head` bottom ≤ next `.progress-track` top; the `hideLabel` bar (last `.progress` in the section) has no `.progress-head`.

## U5 RadioGroup

**index.tsx**
```tsx
export { RadioGroup, type RadioGroupProps, type RadioOption } from "./components/radio-group";
```
**ssr-cases**
```tsx
RadioGroup: () => (
	<RadioGroup label="Rollout" name="rollout" value="onebox" onChange={noop}
		options={[{ value: "staging", label: "Staging" }, { value: "onebox", label: "Onebox" }]} />
),
```
**hydration-cases**: same case as SSR; check `RadioGroup: checkedIs('input[value="onebox"]', true),`

**components.ts**
```ts
{
	name: "RadioGroup",
	description: "A set of native radio buttons in a fieldset for choosing exactly one option.",
	importStatement: 'import { RadioGroup } from "@f0rbit/ui";',
	props: [
		{ name: "options", type: "readonly RadioOption<T>[]", description: "The choices: { value, label, description?, disabled? }" },
		{ name: "value", type: "T | undefined", description: "The controlled selected value; undefined selects nothing" },
		{ name: "onChange", type: "(value: T) => void", description: "Called with the chosen value when the selection changes" },
		{ name: "label", type: "string", description: "The group's accessible name, rendered as the fieldset legend" },
		{ name: "name", type: "string", default: "generated id", description: "The shared form name of the radios" },
		{ name: "orientation", type: '"vertical" | "horizontal"', default: '"vertical"', description: "Layout direction of the options" },
		{ name: "disabled", type: "boolean", default: "false", description: "Disables every radio in the group" },
		{ name: "error", type: "boolean", default: "false", description: "Error styling: error-coloured legend and box edges, aria-invalid on the inputs" },
	],
	examples: [
		{ title: "Basic", code: '<RadioGroup label="Plan" value="free" onChange={setPlan} options={[{ value: "free", label: "Free" }, { value: "team", label: "Team" }]} />' },
		{ title: "With Descriptions", code: '<RadioGroup label="Rollout" value={rollout()} onChange={setRollout} options={[{ value: "staging", label: "Staging", description: "Straight to staging on every push" }]} />' },
	],
	accessibilityNotes: [
		"Native fieldset + legend + radios: the browser provides arrow-key roving selection and form participation",
		"Each option's label wraps its radio, so clicking the text selects it; the description joins the radio's accessible name",
		"Disabled options are skipped by keyboard navigation",
	],
	compositionPatterns: [
		'Controlled: <RadioGroup label="Rollout" value={value()} onChange={setValue} options={options} />',
		'Per-option disable: options={[...options, { value: "full", label: "Full", disabled: true }]}',
	],
	commonMistakes: [
		"Passing a non-string value — RadioGroup is generic over string values only",
		"Omitting onChange in controlled use — the selection freezes",
	],
},
```
**_base.css** — add `.radio` after `.checkbox` in BOTH `:is(...)` lists of the touch-targets block, and inside the same `@media (pointer: coarse)` block:
```css
/* Axis rule: radio options stack in a column by default — no extension along the stacking axis. */
.radio::after {
	inset-block: 0;
}

/* Horizontal groups sit side by side — no extension along the inline axis. */
.radio-group-horizontal .radio::after {
	inset-inline: 0;
}
```
**docs-shots**
- `radio-group-touch` — `/components/radio-group`, `touch + isMobile + compareFine`, assert coarse first. `#radio-group-vertical-demo .radio` (row with description): 3px-inset corner probes of the label rect hit the label subtree; centre probe returns the label; label + box rects byte-equal vs fine run.
- `tap-no-steal-radio-group` — gap midpoint between two adjacent `.radio` rows in `#radio-group-vertical-demo` must not resolve to a neighbouring `.radio`; same for the horizontal gap in `#radio-group-horizontal-demo`.

## U6 Slider

**index.tsx**
```tsx
export { Slider, clampRange, type SliderProps, type SliderSingleProps, type SliderRangeProps } from "./components/slider";
```
**ssr-cases**
```tsx
Slider: () => (
	<>
		<Slider label="deploy size" value={40} onChange={noop} />
		<Slider label="price" range min={0} max={100} minGap={10} value={[20, 70]} onChange={noop} />
	</>
),
```
**hydration-cases**
```tsx
Slider: () => <Slider label="deploy size" value={40} onChange={noop} />,
"Slider (range)": () => <Slider label="price" range value={[20, 70]} onChange={noop} />,
```
checks: `Slider: valueIs("input", "40"),` and `"Slider (range)": valueIs("input", "20"),`

**components.ts**
```ts
{
	name: "Slider",
	description: "A native range input for picking a single value or a start–end range with a minimum gap.",
	importStatement: 'import { Slider } from "@f0rbit/ui";',
	props: [
		{ name: "label", type: "string", description: "Accessible name; range thumbs get \"<label> minimum\"/\"<label> maximum\"" },
		{ name: "value", type: "number | readonly [number, number]", description: "Controlled value; a tuple requires range" },
		{ name: "onChange", type: "(value: number) => void | (value: [number, number]) => void", description: "Fires on every input event with the clamped value" },
		{ name: "range", type: "true", description: "Enables range mode: value becomes a [start, end] tuple" },
		{ name: "minGap", type: "number", default: "0", description: "Range mode: smallest distance between the thumbs" },
		{ name: "min", type: "number", default: "0", description: "Minimum value" },
		{ name: "max", type: "number", default: "100", description: "Maximum value" },
		{ name: "step", type: "number", default: "1", description: "Step size" },
		{ name: "formatValue", type: "(value: number) => string", description: "Rendered as each thumb's aria-valuetext" },
		{ name: "disabled", type: "boolean", default: "false", description: "Disables both thumbs" },
	],
	examples: [
		{ title: "Single", code: '<Slider label="Deploy size" value={40} onChange={setSize} />' },
		{ title: "Range", code: '<Slider label="Price" range minGap={10} value={[20, 80]} onChange={setPrice} />' },
		{ title: "Formatted", code: '<Slider label="Brightness" min={0} max={1} step={0.05} value={b()} formatValue={(v) => `${String(Math.round(v * 100))}%`} onChange={setB} />' },
		{ title: "Disabled", code: '<Slider label="Locked" value={30} disabled />' },
	],
	accessibilityNotes: [
		"Native <input type=\"range\">: keyboard (arrows, PageUp/Down, Home/End) and form participation come for free",
		"Use formatValue so screen readers announce a useful aria-valuetext instead of the raw number",
		"Range thumbs are individually named \"<label> minimum\" and \"<label> maximum\"",
	],
},
```
**_base.css**: none (can't-extend, owner decision).
**docs-shots**
- `slider-box-height` — `/components/slider`, `touch + isMobile + compareFine`, assert coarse first. Each `.slider-input` in `#slider-single-demo`/`#slider-range-demo` height 20px and equal to the fine run's rect.
- `slider-range-thumbs` — `#slider-range-demo`: start ≤ end always; mouse-drag start thumb to far right → start stops at end, never crosses; keyboard: focus start thumb, `End` → start == end.

## U7 Accordion (+ Collapsible headingLevel/disabled)

**index.tsx** — Collapsible line gains the type; Accordion block right after:
```tsx
export { Collapsible, type CollapsibleProps, type CollapsibleHeadingLevel } from "./components/collapsible";
export {
	Accordion,
	AccordionItem,
	type AccordionProps,
	type AccordionSingleProps,
	type AccordionMultipleProps,
	type AccordionItemProps,
	type AccordionHeadingLevel,
} from "./components/accordion";
```
**ssr-cases**
```tsx
Accordion: () => (
	<Accordion type="single" defaultValue="a">
		<AccordionItem value="a" trigger="Item A">Content A</AccordionItem>
		<AccordionItem value="b" trigger="Item B">Content B</AccordionItem>
	</Accordion>
),
```
**hydration-cases**
```tsx
Accordion: () => (
	<Accordion type="single" defaultValue="a">
		<AccordionItem value="a" trigger="item a"><p>content a</p></AccordionItem>
		<AccordionItem value="b" trigger="item b"><p>content b</p></AccordionItem>
	</Accordion>
),
```
(add a check consistent with the file's existing slot checks)

**components.ts** — new entry:
```ts
{
	name: "Accordion",
	description: "Grouped disclosures with single or multiple open mode, built on Collapsible.",
	importStatement: 'import { Accordion, AccordionItem } from "@f0rbit/ui";',
	props: [
		{ name: "type", type: '"single" | "multiple"', description: "Whether one or many items can be open at once" },
		{ name: "value", type: "string | null (single) | string[] (multiple)", description: "Controlled open item(s); null (single) closes all" },
		{ name: "defaultValue", type: "string | null (single) | string[] (multiple)", description: "Initially open item(s) (uncontrolled)" },
		{ name: "onValueChange", type: "(value: string | null) => void (single) | (value: string[]) => void (multiple)", description: "Called with the next open value(s)" },
		{ name: "collapsible", type: "boolean", default: "true", description: "single mode: allow the last open item to be closed" },
		{ name: "headingLevel", type: "2 | 3 | 4 | 5 | 6", default: "3", description: "Heading level wrapping each item's trigger" },
	],
	examples: [
		{ title: "Single", code: '<Accordion type="single" collapsible>\n  <AccordionItem value="a" trigger="Item A">Content A</AccordionItem>\n  <AccordionItem value="b" trigger="Item B">Content B</AccordionItem>\n</Accordion>' },
		{ title: "Multiple", code: '<Accordion type="multiple" defaultValue={["a"]}>\n  <AccordionItem value="a" trigger="Item A">Content A</AccordionItem>\n  <AccordionItem value="b" trigger="Item B">Content B</AccordionItem>\n</Accordion>' },
	],
	accessibilityNotes: [
		"Each trigger sits inside a heading (h3 by default; headingLevel to change)",
		"aria-expanded/aria-controls on the trigger; the content is a region labelled by the trigger",
		"ArrowUp/ArrowDown/Home/End move focus between triggers, skipping disabled items",
	],
	compositionPatterns: [
		"FAQ list: <Accordion type=\"single\">{faqs.map(faq => <AccordionItem value={faq.id} trigger={faq.q}>{faq.a}</AccordionItem>)}</Accordion>",
		"Settings groups: type=\"multiple\" so several sections stay open while configuring",
	],
	commonMistakes: [
		"Using AccordionItem outside an Accordion — there it degrades to an uncontrolled Collapsible",
		"Mixing modes — the value's type follows type (string | null vs string[])",
	],
},
```
Collapsible entry — append to `props`:
```ts
{ name: "headingLevel", type: "2 | 3 | 4 | 5 | 6", description: "Wrap the trigger in an <h2>–<h6> heading" },
{ name: "disabled", type: "boolean", description: "Disable the trigger" },
```
**docs-shots** `accordion-heading` — `/components/accordion`, first `.accordion`: the first `.collapsible-trigger`'s ancestor heading is `H3` and contains that button; trigger has `aria-expanded`.

## U8 Modal start/end + AlertDialog + confirmDialog

**index.tsx** (Feedback section, after the Toaster block):
```tsx
export {
	AlertDialog,
	AlertDialogHost,
	confirmDialog,
	type AlertDialogProps,
	type AlertDialogTone,
	type ConfirmDialogOptions,
} from "./components/alert-dialog";
```
**ssr-cases**
```tsx
	AlertDialog: () => <AlertDialog open={false} title="Delete item?" description="This cannot be undone." />,
	AlertDialogHost: () => <AlertDialogHost />,
```
**ssr.ts** — add `"AlertDialog"` and `"AlertDialogHost"` to `EMPTY_OK` (portalled, closed).
**hydration-cases**: none.

**components.ts** — new entry:
```ts
{
	name: "AlertDialog",
	description: "A modal confirmation with confirm and cancel, raised imperatively with confirmDialog() and rendered by one AlertDialogHost.",
	importStatement: 'import { AlertDialog, AlertDialogHost, confirmDialog } from "@f0rbit/ui";',
	props: [
		{ name: "open", type: "boolean", description: "Controls dialog visibility" },
		{ name: "title", type: "string", description: "Dialog title; labels the dialog (aria-labelledby)" },
		{ name: "description", type: "string", description: "Explains the consequence; wired as aria-describedby" },
		{ name: "confirmLabel", type: "string", default: '"Confirm"', description: "Label of the confirm button" },
		{ name: "cancelLabel", type: "string", default: '"Cancel"', description: "Label of the cancel button, which is focused on open" },
		{ name: "tone", type: '"default" | "destructive"', default: '"default"', description: "destructive renders the confirm button as variant=\"secondary\" tone=\"error\"" },
		{ name: "onConfirm", type: "() => void | Promise<void>", description: "Runs on confirm; a returned promise shows a loading state until it settles" },
		{ name: "onCancel", type: "() => void", description: "Runs on Cancel or Escape" },
	],
	examples: [
		{ title: "Imperative confirm", code: "import { AlertDialogHost, confirmDialog } from \"@f0rbit/ui\";\n\n// once, near the root of the app\n<AlertDialogHost />\n\n// anywhere\nconst confirmed = await confirmDialog({ title: \"Deploy to production?\" });" },
	],
	accessibilityNotes: [
		"role='alertdialog', aria-labelledby the title, aria-describedby the description",
		"The scrim never closes it and there is no × — the ways out are the buttons and Escape",
		"Escape cancels; focus returns to the opener",
		"Focus lands on the Cancel button on open, so Enter takes the safe path",
	],
	compositionPatterns: [
		"confirmDialog() anywhere + one <AlertDialogHost /> near the root, mirroring toast()/Toaster",
		"Controlled alternative: <AlertDialog open={open()} onConfirm={async () => { await doDelete(); setOpen(false); }} />",
	],
	commonMistakes: [
		"Mounting more than one AlertDialogHost — confirmDialog() feeds every mounted host, like Toaster",
		"Using confirmDialog for information-only notices — use toast() instead",
		"Skipping the description for destructive actions",
	],
},
```
Modal entry — replace `props` with:
```ts
props: [
	{ name: "open", type: "boolean", description: "Controls modal visibility" },
	{ name: "onClose", type: "() => void", description: "Callback when modal is closed" },
	{ name: "placement", type: '"center" | "sheet" | "full" | "start" | "end"', default: '"center"', description: "sheet anchors the dialog to the bottom edge of the viewport (the mobile pattern); start/end are full-height side sheets on the logical inline edges (there is no separate Drawer component); full covers the viewport edge to edge, square-cornered" },
	{ name: "dismissOnScrim", type: "boolean", default: "true", description: "Whether a click on the scrim closes the modal; set false for must-answer dialogs (AlertDialog does this automatically)" },
	{ name: "initialFocus", type: 'ModalInitialFocus — "dialog" | (() => HTMLElement | null | undefined)', description: "Where focus lands on open, instead of the default order: an element with autofocus, then the first focusable that isn't the header ×, then the dialog" },
],
```
and in its `accessibilityNotes` replace `"Clicking backdrop closes the modal"` with `"Clicking the scrim closes the modal (dismissOnScrim={false} opts out)"`.

**docs-shots**
- `modal-side-end` — `/components/modal`, desktop; open via `#modal-side-demo` "open end sheet"; dialog right edge flush with viewport right (≤3px), width ≤ min(28rem, 100vw).
- `modal-side-start` — mirrored, left edge.
- `alert-dialog-initial-focus` — `/components/alert-dialog`, open via `#alert-dialog-demo`; `document.activeElement` is the Cancel button.
- `alert-dialog-escape` — same demo; click the overlay first → dialog stays open; Escape once → dialog gone, focus back on the opener.
- `alert-dialog-queue` — `#alert-dialog-imperative-demo`, "queue two dialogs": confirm the first → the second's title appears, first gone; never two stacked.

**CHANGELOG (breaking)**: `ModalPlacement` widens to include `"start" | "end"` (type-level breaking for exhaustive switches). Modal gains `dismissOnScrim` (default `true`). New exports `AlertDialog`, `AlertDialogHost`, `confirmDialog`.

## U12 Tree rich rows (#38)

**index.tsx** — replace the Tree export:
```tsx
export { Tree, buildTree, type TreeProps, type TreeNode, type TreeNodeState, type FlatTreeItem } from "./components/tree";
```
**ssr-cases** — after the existing `Tree:` case:
```tsx
	"Tree (renderBody)": () => (
		<Tree
			nodes={[{ id: "1", label: "root", data: "root body", children: [{ id: "2", label: "leaf", data: "leaf body" }] }]}
			defaultExpanded={["1"]}
			renderBody={(node) => <p>body for {node.data}</p>}
		/>
	),
```
**hydration-cases** — add `Tree` to imports:
```tsx
	Tree: () => (
		<Tree
			nodes={[{ id: "1", label: "root", data: "root body", children: [{ id: "2", label: "leaf", data: "leaf body" }] }]}
			defaultExpanded={["1"]}
			renderBody={(node) => <p>body for {node.data}</p>}
		/>
	),
```
(add a check that `.tree-body` text survives hydration)

**components.ts** — Tree entry: replace the `renderNode` prop row and add `renderBody`:
```ts
			{ name: "renderNode", type: "(node: TreeNode, depth: number, state: TreeNodeState) => JSX.Element", description: "Custom node label rendering; state has reactive expanded, toggle() and childCount" },
			{ name: "renderBody", type: "(node: TreeNode, depth: number, state: TreeNodeState) => JSX.Element", description: "Block zone under the row's header, aligned to the content column (rich/tall rows, e.g. threaded comments)" },
```
add to `compositionPatterns`:
```ts
			"Threaded discussion: <Tree renderBody={(node, d, state) => <div><p>{node.data.text}</p>{!state.expanded && state.childCount > 0 && <p>{state.childCount} replies hidden</p>}</div>} />",
```
**custom.css** (`docs/src/styles/custom.css`):
```css
/* Threaded-discussion demo bodies (tree.mdx, TreeThreadDemo) */
.tree-thread p {
	margin: 0 0 var(--space-2xs) 0;
}

.tree-thread-hidden {
	color: var(--fg-subtle);
}
```
**docs-shots**
- `tree-file-unchanged` — `/components/tree/`, desktop. In the pre-existing demos (`[data-demo="long-rows"]` + basic/controlled): no `.tree-body`; `.tree-main` without `.has-toggle` → `.tree-guides` height 24px; with `.has-toggle` → 30px; every `.tree-guide-line`/`.tree-guide-empty` width 20px; each row's `.tree-line` height == its `.tree-guides` height. (Rails on chevron rows now span the full 30px — expected.)
- `tree-thread-rails-continuous` — `[data-demo="thread"]`: for every `.tree-main` containing a `.tree-body`, guides height ≥ `.tree-line` + `.tree-body` heights and == `.tree-main` height; `.tree-guide-corner` in a `.has-toggle` node has `::after` top `15px`; the collapsed `rollback` node's body contains "2 replies hidden".
- keep existing `tree-long-rows-390`.

**CHANGELOG**: Tree rich rows (#38): `renderBody`; third `state` arg (`expanded`, `toggle()`, `childCount`); children nest in `role="group"` (breaking for CSS/tests expecting flat siblings; accessible name of a treeitem now includes descendants); full-height guides with elbow pinned to header line; `line-height: 0` scoped to guides; `--tree-indent` / `--tree-row-height`; keyboard ignores interactive descendants. Closes #38.

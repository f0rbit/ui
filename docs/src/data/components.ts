export interface PropMeta {
	name: string;
	type: string;
	default?: string;
	description: string;
}

export interface ExampleMeta {
	title: string;
	code: string;
}

export interface ComponentMeta {
	name: string;
	description: string;
	importStatement: string;
	props: PropMeta[];
	examples: ExampleMeta[];
	accessibilityNotes?: string[];
	compositionPatterns?: string[];
	commonMistakes?: string[];
}

export const components: ComponentMeta[] = [
	{
		name: "Button",
		description: "A clickable button with multiple variants and sizes.",
		importStatement: 'import { Button } from "@f0rbit/ui";',
		props: [
			{ name: "variant", type: '"primary" | "secondary" | "ghost"', description: "Visual style variant (required)" },
			{ name: "tone", type: '"accent" | "info" | "success" | "warning" | "error"', description: "Colour tone; inherits from a Banner when unset" },
			{ name: "size", type: '"sm" | "md" | "lg"', default: '"md"', description: "Button size" },
			{ name: "icon", type: "boolean", default: "false", description: "Render as square icon-only button" },
			{ name: "label", type: "string", description: "Accessible label for icon buttons (sets aria-label)" },
			{ name: "loading", type: "boolean", default: "false", description: "Show loading spinner" },
			{ name: "disabled", type: "boolean", default: "false", description: "Disable the button" },
			{ name: "pressed", type: "boolean", description: "Toggle-button state: renders aria-pressed and the 14% pressed wash; omit it to keep a plain button (a raw aria-pressed gets the look too)" },
		],
		examples: [
			{ title: "Basic", code: "<Button variant=\"primary\">Click me</Button>" },
			{ title: "Variants", code: '<Button variant="secondary">Secondary</Button>\n<Button variant="ghost">Ghost</Button>\n<Button variant="secondary" tone="error">Delete</Button>' },
			{ title: "Sizes", code: '<Button variant="primary" size="sm">Small</Button>\n<Button variant="primary" size="md">Medium</Button>\n<Button variant="primary" size="lg">Large</Button>' },
			{ title: "Loading", code: "<Button variant=\"primary\" loading>Loading...</Button>" },
			{ title: "Icon Button", code: '<Button variant="primary" icon label="Add"><PlusIcon /></Button>\n<Button icon label="Edit" variant="ghost"><EditIcon /></Button>' },
		],
		accessibilityNotes: [
			"Always use the label prop for icon-only buttons (sets aria-label)",
			"Loading state announces to screen readers via aria-busy",
			"Disabled buttons are focusable but not interactive",
		],
		compositionPatterns: [
			"Use with Dropdown: <Dropdown trigger={(p) => <Button variant=\"primary\" {...p}>Menu</Button>}>…</Dropdown>",
			"Use in Modal footer: <ModalFooter><Button variant=\"ghost\">Cancel</Button><Button variant=\"primary\">Confirm</Button></ModalFooter>",
			"Use in Card: <CardFooter><Button variant=\"primary\">Action</Button></CardFooter>",
		],
		commonMistakes: [
			"Forgetting label prop on icon buttons - screen readers won't announce the purpose",
			"Using loading without disabling form submission - can cause double submits",
			"Using ghost variant for primary actions - use primary for main CTAs",
		],
	},
	{
		name: "Badge",
		description: "A small label for categorization or status indication.",
		importStatement: 'import { Badge } from "@f0rbit/ui";',
		props: [
			{ name: "variant", type: '"default" | "success" | "error" | "warning" | "info" | "accent"', default: '"default"', description: "Tone; uses the tone's -bg/-fg/-border triplet. accent is tinted the same way (10% accent fill, --accent text, 35% accent edge)" },
			{ name: "size", type: '"sm" | "md"', default: '"md"', description: "Size" },
			{ name: "shape", type: '"pill" | "square" | "plain"', default: '"pill"', description: "pill is the status badge; square is an outline chip for tags and counts; plain is the bare text with no chrome, for counts beside a label" },
			{ name: "dot", type: "boolean", default: "false", description: "Leading status dot in the badge's colour" },
			{ name: "onRemove", type: "(e: MouseEvent) => void", description: "Renders a remove button" },
			{ name: "removeLabel", type: "string", description: "Accessible name of the remove button" },
		],
		examples: [
			{ title: "Basic", code: "<Badge>Default</Badge>" },
			{ title: "Variants", code: '<Badge variant="success">Success</Badge>\n<Badge variant="error">Error</Badge>\n<Badge variant="warning">Warning</Badge>\n<Badge variant="info">Info</Badge>\n<Badge variant="accent">Accent</Badge>' },
		],
		accessibilityNotes: [
			"Badge is purely visual - not announced separately by screen readers",
			"Content inside Badge is read as normal text",
		],
		compositionPatterns: [
			"In Card header: <CardTitle>Title <Badge>New</Badge></CardTitle>",
			"With Button: <Button variant=\"primary\">Updates <Badge variant=\"accent\">3</Badge></Button>",
			"Group badges with cluster: <div class=\"cluster\"><Badge>Tag1</Badge><Badge>Tag2</Badge></div>",
		],
		commonMistakes: [
			"Using Badge for interactive elements - use Button instead",
			"Relying on color alone to convey meaning - always include text",
		],
	},
	{
		name: "Card",
		description: "A container component for grouping related content.",
		importStatement: 'import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from "@f0rbit/ui";',
		props: [
			{ name: "variant", type: '"outline" | "elevated"', default: '"outline"', description: "outline is border-first with no fill (edge: --border-card); elevated is filled with a shadow" },
			{ name: "interactive", type: "boolean", default: "false", description: "Enable hover effects for clickable cards" },
		],
		examples: [
			{
				title: "Basic",
				code: "<Card>\n  <CardHeader>\n    <CardTitle>Card Title</CardTitle>\n    <CardDescription>Card description text</CardDescription>\n  </CardHeader>\n  <CardContent>Main content goes here</CardContent>\n  <CardFooter>Footer content</CardFooter>\n</Card>",
			},
			{ title: "Interactive", code: "<Card interactive>\n  <CardContent>Click me!</CardContent>\n</Card>" },
		],
		accessibilityNotes: [
			"Interactive cards should have role='button' or be wrapped in a link",
			"Use CardTitle for proper heading hierarchy",
		],
		compositionPatterns: [
			"With form: <Card><CardContent><FormField>...</FormField></CardContent><CardFooter><Button variant=\"primary\">Submit</Button></CardFooter></Card>",
			"With tabs: <Card><Tabs>...</Tabs></Card>",
			"Card grid: <div class=\"grid\"><Card>...</Card><Card>...</Card></div>",
		],
		commonMistakes: [
			"Using interactive without adding click handler or wrapping in link",
			"Nesting interactive cards - avoid nested clickable elements",
			"Missing CardHeader/CardContent structure - use sub-components for consistency",
		],
	},
	{
		name: "Modal",
		description: "A dialog overlay for focused user interactions.",
		importStatement: 'import { Modal, ModalHeader, ModalTitle, ModalBody, ModalFooter } from "@f0rbit/ui";',
		props: [
			{ name: "open", type: "boolean", description: "Controls modal visibility" },
			{ name: "onClose", type: "() => void", description: "Callback when modal is closed" },
			{ name: "placement", type: '"center" | "sheet" | "full" | "start" | "end"', default: '"center"', description: "sheet anchors the dialog to the bottom edge of the viewport (the mobile pattern); start/end are full-height side sheets on the logical inline edges (there is no separate Drawer component); full covers the viewport edge to edge, square-cornered" },
			{ name: "dismissOnScrim", type: "boolean", default: "true", description: "Whether a click on the scrim closes the modal; set false for must-answer dialogs (AlertDialog does this automatically)" },
			{ name: "initialFocus", type: 'ModalInitialFocus — "dialog" | (() => HTMLElement | null | undefined)', description: "Where focus lands on open, instead of the default order: an element with autofocus, then the first focusable that isn't the header close button, then the dialog" },
		],
		examples: [
			{
				title: "Basic",
				code: "const [open, setOpen] = createSignal(false);\n\n<Button variant=\"secondary\" onClick={() => setOpen(true)}>Open Modal</Button>\n<Modal open={open()} onClose={() => setOpen(false)}>\n  <ModalHeader>\n    <ModalTitle>Modal Title</ModalTitle>\n  </ModalHeader>\n  <ModalBody>Modal content</ModalBody>\n  <ModalFooter>\n    <Button variant=\"secondary\" onClick={() => setOpen(false)}>Close</Button>\n  </ModalFooter>\n</Modal>",
			},
		],
		accessibilityNotes: [
			"Focus is trapped inside modal when open",
			"On open, focus lands on an element with autofocus, then the first focusable that isn't the header close button, then the dialog — the close button is never the default target",
			"ESC key closes the modal",
			"Clicking the scrim closes the modal (dismissOnScrim={false} opts out)",
			"Uses aria-modal and role='dialog'",
			"ModalTitle is announced as the dialog label",
		],
		compositionPatterns: [
			"Confirmation dialog: <ModalFooter><Button variant=\"ghost\" onClick={onClose}>Cancel</Button><Button variant=\"secondary\" tone=\"error\" onClick={onConfirm}>Delete</Button></ModalFooter>",
			"Form modal: <ModalBody><form><FormField>...</FormField></form></ModalBody>",
			"With Stepper: <ModalBody><Stepper>...</Stepper></ModalBody> for wizard flows",
		],
		commonMistakes: [
			"Forgetting onClose handler - modal won't close on backdrop click or ESC",
			"Not providing ModalTitle - screen readers need a label for the dialog",
			"Putting autofocus elements without considering keyboard users",
		],
	},
	{
		name: "Dropdown",
		description: "A floating menu opened by a render-prop trigger element.",
		importStatement: 'import { Dropdown, DropdownMenu, DropdownItem, DropdownDivider } from "@f0rbit/ui";',
		props: [
			{
				name: "trigger",
				type: "(props: DropdownTriggerProps) => JSX.Element",
				description: "Render the trigger element, spreading the provided props onto it",
			},
			{ name: "children", type: "JSX.Element", description: "Menu content (DropdownMenu, DropdownItem, DropdownDivider)" },
			{
				name: "align",
				type: '"start" | "end"',
				description: 'DropdownMenu — which edge of the trigger the menu aligns to (default "end")',
			},
			{
				name: "avoidCollisions",
				type: "boolean",
				default: "true",
				description: "Flip to the other side and shift the menu at the viewport edge (default true); false keeps the exact preferred placement — the menu still renders in the top layer",
			},
			{
				name: "shortcut",
				type: "JSX.Element",
				description: "DropdownItem — right-aligned shortcut hint, rendered in .dropdown-shortcut",
			},
		],
		examples: [
			{
				title: "Basic",
				code: '<Dropdown trigger={(p) => <Button variant="secondary" {...p}>Open Menu</Button>}>\n  <DropdownMenu>\n    <DropdownItem onClick={() => console.log("Item 1")}>Item 1</DropdownItem>\n    <DropdownItem onClick={() => console.log("Item 2")}>Item 2</DropdownItem>\n    <DropdownDivider />\n    <DropdownItem onClick={() => console.log("Item 3")}>Item 3</DropdownItem>\n  </DropdownMenu>\n</Dropdown>',
			},
		],
		accessibilityNotes: [
			"Menu opens on click or keyboard (Enter/Space/ArrowDown); closes on an outside pointer press, Escape or Tab",
			"Keyboard open focuses the first enabled item; ArrowUp open focuses the last",
			"Arrow keys navigate between enabled items and wrap; Home/End jump to the ends",
			"Enter/Space activates the focused item and returns focus to the trigger",
		],
		compositionPatterns: [
			"Actions menu: <DropdownItem><EditIcon /> Edit</DropdownItem>",
			"Danger item: Use text-danger class for destructive actions",
			'With Button: trigger={(p) => <Button variant="primary" icon label="More" {...p}><MoreIcon /></Button>}',
			"Keyboard shortcuts: <DropdownItem shortcut={<Kbd><IconCommand size=\"1em\" label=\"Command\" />K</Kbd>}>Command palette</DropdownItem>",
			"ContextMenu uses the same DropdownMenu/DropdownItem/DropdownDivider as its menu content",
		],
		commonMistakes: [
			"Putting complex interactive content in DropdownItem - keep items simple",
			"Using for navigation - consider a proper nav component instead",
			"Dropping the trigger props instead of spreading them - always {...p} onto the trigger element",
		],
	},
	{
		name: "Collapsible",
		description: "An expandable/collapsible content section.",
		importStatement: 'import { Collapsible } from "@f0rbit/ui";',
		props: [
			{ name: "trigger", type: "JSX.Element | string", description: "Content shown in the trigger area" },
			{ name: "defaultOpen", type: "boolean", default: "false", description: "Initial open state (uncontrolled)" },
			{ name: "open", type: "boolean", description: "Controlled open state" },
			{ name: "onOpenChange", type: "(open: boolean) => void", description: "Callback when open state changes" },
			{ name: "headingLevel", type: "2 | 3 | 4 | 5 | 6", default: "3", description: "Wrap the trigger in an <h2>–<h6> heading" },
			{ name: "disabled", type: "boolean", default: "false", description: "Disable the trigger" },
		],
		examples: [
			{ title: "Basic", code: '<Collapsible trigger="Click to expand">\n  <p>This content is collapsible.</p>\n</Collapsible>' },
			{ title: "Default Open", code: '<Collapsible trigger="Already expanded" defaultOpen>\n  <p>This is visible by default.</p>\n</Collapsible>' },
		],
		accessibilityNotes: [
			"Trigger is keyboard accessible (Enter/Space to toggle)",
			"Uses aria-expanded to announce state",
			"Content region is properly associated with trigger",
		],
		compositionPatterns: [
			"FAQ list: <div class=\"stack\">{faqs.map(faq => <Collapsible trigger={faq.q}>{faq.a}</Collapsible>)}</div>",
			"Custom trigger: <Collapsible trigger={<div class=\"row\"><span>Title</span><Chevron /></div>}>...</Collapsible>",
			"Nested: Collapsibles can be nested for hierarchical content",
		],
		commonMistakes: [
			"Using both defaultOpen and open props - pick controlled or uncontrolled",
			"Complex interactive content in trigger - keep trigger simple",
		],
	},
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
			'FAQ list: <Accordion type="single">{faqs.map(faq => <AccordionItem value={faq.id} trigger={faq.q}>{faq.a}</AccordionItem>)}</Accordion>',
			'Settings groups: type="multiple" so several sections stay open while configuring',
		],
		commonMistakes: [
			"Using AccordionItem outside an Accordion — there it degrades to an uncontrolled Collapsible",
			"Mixing modes — the value's type follows type (string | null vs string[])",
		],
	},
	{
		name: "Stepper",
		description: "A multi-step progress indicator.",
		importStatement: 'import { Stepper, Step } from "@f0rbit/ui";',
		props: [{ name: "orientation", type: '"horizontal" | "vertical"', default: '"horizontal"', description: "Layout direction of steps" }],
		examples: [
			{
				title: "Basic",
				code: '<Stepper>\n  <Step title="Step 1" description="First step" status="completed" />\n  <Step title="Step 2" description="Second step" status="current" />\n  <Step title="Step 3" description="Third step" status="upcoming" />\n</Stepper>',
			},
			{ title: "Vertical", code: '<Stepper orientation="vertical">\n  <Step title="Step 1" status="completed" />\n  <Step title="Step 2" status="current" />\n  <Step title="Step 3" status="upcoming" />\n</Stepper>' },
		],
		accessibilityNotes: [
			"Steps announce their status via aria-current for current step",
			"Completed steps show checkmark for visual confirmation",
		],
		compositionPatterns: [
			"Wizard in Modal: <ModalBody><Stepper>...</Stepper><div>{stepContent()}</div></ModalBody>",
			"Checkout flow: Map step index to status based on current step",
		],
		commonMistakes: [
			"Making Step indicators clickable without implementing navigation",
			"Not updating status props when step changes",
		],
	},
	{
		name: "Step",
		description: "Individual step within a Stepper component.",
		importStatement: 'import { Step } from "@f0rbit/ui";',
		props: [
			{ name: "title", type: "string", description: "Step title text" },
			{ name: "description", type: "string", description: "Optional description below the title" },
			{ name: "icon", type: "JSX.Element", description: "Custom icon for the step indicator" },
			{ name: "status", type: '"completed" | "current" | "upcoming"', default: '"upcoming"', description: "Current status of the step" },
		],
		examples: [
			{ title: "Completed", code: '<Step title="Done" status="completed" />' },
			{ title: "Current", code: '<Step title="In Progress" status="current" />' },
		],
	},
	{
		name: "Input",
		description: "A text input field for single-line user input.",
		importStatement: 'import { Input } from "@f0rbit/ui";',
		props: [
			{ name: "error", type: "boolean", default: "false", description: "Show error styling" },
			{ name: "disabled", type: "boolean", default: "false", description: "Disable the input" },
			{ name: "placeholder", type: "string", description: "Placeholder text" },
		],
		examples: [
			{ title: "Basic", code: '<Input placeholder="Enter text..." />' },
			{ title: "Error State", code: '<Input error placeholder="Invalid input" />' },
			{ title: "Disabled", code: '<Input disabled value="Disabled input" />' },
		],
		accessibilityNotes: [
			"Always pair with FormField for proper label association",
			"Error state is visual only - use FormField error prop for error message",
			"Use aria-describedby for additional context if not using FormField",
		],
		compositionPatterns: [
			"With FormField: <FormField label=\"Email\" id=\"email\"><Input id=\"email\" type=\"email\" /></FormField>",
			"With icon: Wrap in div.row and add icon before/after Input",
		],
		commonMistakes: [
			"Using Input without FormField - missing accessible label",
			"Setting error={true} without showing error message",
			"Forgetting to match id prop with FormField id",
		],
	},
	{
		name: "Textarea",
		description: "A multi-line text input field.",
		importStatement: 'import { Textarea } from "@f0rbit/ui";',
		props: [
			{ name: "error", type: "boolean", default: "false", description: "Show error styling" },
			{ name: "disabled", type: "boolean", default: "false", description: "Disable the textarea" },
			{ name: "value", type: "string", description: "Bound value: rendered as the text on the server, synced to .value on the client" },
			{ name: "placeholder", type: "string", description: "Placeholder text" },
		],
		examples: [
			{ title: "Basic", code: '<Textarea placeholder="Enter multiple lines..." />' },
			{ title: "Error State", code: '<Textarea error placeholder="Invalid content" />' },
		],
		accessibilityNotes: [
			"Always pair with FormField for proper label association",
			"Same accessibility considerations as Input",
		],
		compositionPatterns: [
			"With FormField: <FormField label=\"Description\"><Textarea rows={4} /></FormField>",
		],
		commonMistakes: [
			"Using Textarea without FormField - missing accessible label",
		],
	},
	{
		name: "Select",
		description: "A dropdown select input for choosing from options.",
		importStatement: 'import { Select } from "@f0rbit/ui";',
		props: [
			{ name: "error", type: "boolean", default: "false", description: "Show error styling" },
			{ name: "disabled", type: "boolean", default: "false", description: "Disable the select" },
			{ name: "value", type: "string | string[]", description: "Selected value: marks the matching option selected on the server, synced to .value on the client (string[] with multiple)" },
		],
		examples: [
			{ title: "Basic", code: '<Select>\n  <option value="">Select an option</option>\n  <option value="1">Option 1</option>\n  <option value="2">Option 2</option>\n  <option value="3">Option 3</option>\n</Select>' },
			{ title: "Error State", code: '<Select error>\n  <option value="">Select required</option>\n</Select>' },
		],
		accessibilityNotes: [
			"Uses native select element - fully accessible by default",
			"Pair with FormField for label association",
		],
		compositionPatterns: [
			"With FormField: <FormField label=\"Country\" required><Select>...</Select></FormField>",
		],
		commonMistakes: [
			"Using Select without FormField - missing accessible label",
			"Forgetting empty first option for placeholder",
		],
	},
	{
		name: "NumberInput",
		description: "A numeric spinbutton field with a trailing −/+ pair — arrows, PageUp/Down and Home/End step the value; commits clamp and snap on blur or Enter.",
		importStatement: 'import { NumberInput } from "@f0rbit/ui";',
		props: [
			{ name: "label", type: "string", description: "Accessible name of the spinbutton, shown as a visible caption unless hideLabel is set" },
			{ name: "hideLabel", type: "boolean", default: "false", description: "Hide the visible caption; label stays the accessible name (aria-label), for dense rows and tables" },
			{ name: "value", type: "number | null", description: "Controlled value; null renders an empty field" },
			{ name: "onChange", type: "(value: number | null) => void", description: "Called with the committed, clamped + snapped value; clearing the field commits null" },
			{ name: "min", type: "number", default: "0", description: "Lower bound" },
			{ name: "max", type: "number", default: "100", description: "Upper bound" },
			{ name: "step", type: "number", default: "1", description: "Grid the value snaps to; PageUp/Down move 10 steps" },
			{ name: "format", type: "(value: number) => string", default: "Intl.NumberFormat", description: "Formats the committed value for display" },
			{ name: "parse", type: "(text: string) => number | null", default: "Number()", description: "Parses typed text on commit; returning null reverts the edit (empty/whitespace commits null without calling parse)" },
			{ name: "error", type: "boolean", default: "false", description: "Error styling on the field" },
			{ name: "disabled", type: "boolean", default: "false", description: "Disable the field and both steppers" },
		],
		examples: [
			{ title: "Basic", code: '<NumberInput label="replicas" min={0} max={12} value={4} onChange={setReplicas} />' },
		],
		accessibilityNotes: [
			"The field is a text input with role=\"spinbutton\" and aria-valuenow/min/max (plus aria-valuetext from format)",
			"The −/+ steppers have tabindex -1 and are labelled Decrease / Increase",
			"No mouse-wheel stepping",
			"Arrow keys step, PageUp/PageDown step 10×, Home/End jump to the bounds; commits clamp and snap on blur or Enter",
		],
		commonMistakes: [
			"Treating the displayed text as the value while editing — it is a draft; only commit applies it",
			"Expecting a garbage entry to show as an error — parse returning null silently reverts the edit",
			"Forgetting that an empty field is a real value here — clearing commits null, so value must accept null",
		],
	},
	{
		name: "Status",
		description: "A status indicator with colored dot and label.",
		importStatement: 'import { Status } from "@f0rbit/ui";',
		props: [
			{ name: "state", type: '"active" | "inactive" | "error" | "pending"', description: "Status state determining color and default label" },
			{ name: "variant", type: '"pill" | "dot"', default: '"pill"', description: 'pill is the default label + chrome; dot is the bare dot, role="img" with the state as its accessible name' },
			{ name: "label", type: "string", description: "Custom label text (overrides default)" },
		],
		examples: [
			{ title: "States", code: '<Status state="active" />\n<Status state="inactive" />\n<Status state="error" />\n<Status state="pending" />' },
			{ title: "Custom Label", code: '<Status state="active" label="Online" />' },
		],
		accessibilityNotes: [
			"Status label is always shown (not just color)",
			"Color is supplementary, not sole indicator",
		],
		compositionPatterns: [
			"In table row: <td><Status state={row.status} /></td>",
			"In Card header: <CardHeader><div class=\"row-between\"><CardTitle>Server</CardTitle><Status state=\"active\" /></div></CardHeader>",
		],
		commonMistakes: [
			"Relying on color alone - always provide meaningful label",
		],
	},
	{
		name: "Stat",
		description: "A display component for statistics with value and label.",
		importStatement: 'import { Stat } from "@f0rbit/ui";',
		props: [
			{ name: "value", type: "string | number", description: "The statistic value to display" },
			{ name: "label", type: "string", description: "Label describing the statistic" },
			{ name: "delta", type: "StatDelta", description: "{ value, tone?, direction? }: a change under the label, coloured by tone; direction adds an arrow" },
		],
		examples: [
			{ title: "Basic", code: '<Stat value={42} label="Total Users" />' },
			{ title: "String Value", code: '<Stat value="99.9%" label="Uptime" />' },
			{ title: "With a delta", code: '<Stat value="1,204" label="requests" delta={{ value: "+12%", tone: "success", direction: "up" }} />' },
		],
		accessibilityNotes: [
			"Label and value are properly associated for screen readers",
		],
		compositionPatterns: [
			"Stats grid: <div class=\"grid-3\">{stats.map(s => <Stat value={s.value} label={s.label} />)}</div>",
			"In Card: <Card><CardContent><div class=\"grid-3\"><Stat /><Stat /><Stat /></div></CardContent></Card>",
		],
		commonMistakes: [
			"Inferring tone from direction - up isn't always good (errors up = error tone)",
			"Using for interactive data - Stat is display only",
		],
	},
	{
		name: "Spinner",
		description: "A loading indicator animation.",
		importStatement: 'import { Spinner } from "@f0rbit/ui";',
		props: [{ name: "size", type: '"sm" | "md" | "lg"', default: '"md"', description: "Size of the spinner" }],
		examples: [{ title: "Sizes", code: '<Spinner size="sm" />\n<Spinner size="md" />\n<Spinner size="lg" />' }],
		accessibilityNotes: [
			"Respects prefers-reduced-motion (animation disabled)",
			"Add aria-label or sr-only text for screen readers when used standalone",
		],
		compositionPatterns: [
			"In Button: <Button variant=\"primary\" loading> uses Spinner internally",
			"Loading state: <Show when={loading()} fallback={<Content />}><Spinner /></Show>",
			"Centered loading: <div class=\"stack\" style=\"align-items: center\"><Spinner /><span class=\"text-muted\">Loading...</span></div>",
		],
		commonMistakes: [
			"Using without accessible label - add sr-only text nearby",
		],
	},
	{
		name: "Empty",
		description: "A placeholder for empty states with optional icon and message.",
		importStatement: 'import { Empty } from "@f0rbit/ui";',
		props: [
			{ name: "icon", type: "JSX.Element", description: "Icon to display above the message" },
			{ name: "title", type: "string", description: "Main title text" },
			{ name: "description", type: "string", description: "Additional description text" },
			{ name: "children", type: "JSX.Element", description: "Additional content (e.g., action buttons)" },
		],
		examples: [
			{ title: "Basic", code: '<Empty\n  title="No items found"\n  description="Try adjusting your filters"\n/>' },
			{ title: "With Action", code: '<Empty title="No data" description="Get started by adding an item">\n  <Button variant="primary">Add Item</Button>\n</Empty>' },
		],
		accessibilityNotes: [
			"Title is a heading (h3) for proper document structure",
			"Action buttons remain fully accessible",
		],
		compositionPatterns: [
			"List empty state: <Show when={items.length === 0}><Empty title=\"No items\" /></Show>",
			"Search empty: <Empty icon={<SearchIcon />} title=\"No results\" description={`No results for \"${query}\"`} />",
		],
		commonMistakes: [
			"Using Empty for a full-page error - use ErrorState",
		],
	},
	{
		name: "ErrorState",
		description: "A page-level state (401, 404, 500): a code line, a prominent heading, a short explanation and a way out.",
		importStatement: 'import { ErrorState } from "@f0rbit/ui";',
		props: [
			{ name: "title", type: "JSX.Element", description: "The page heading, e.g. \"page not found\"" },
			{ name: "code", type: "JSX.Element", description: "Mono code line above the heading, e.g. 404" },
			{ name: "description", type: "JSX.Element", description: "A sentence of help, capped at ~44ch" },
			{ name: "actions", type: "JSX.Element", description: "Buttons or links in a wrapping row; at most one primary" },
			{ name: "align", type: '"start" | "center"', default: '"start"', description: "Left-aligned with the page, or centred" },
			{ name: "level", type: "1 | 2", default: "1", description: "Heading level; 2 when the page already has an h1" },
		],
		examples: [
			{ title: "Not found", code: 'import { ErrorState, Button } from "@f0rbit/ui";\n\n<ErrorState\n  code="404"\n  title="page not found"\n  description="It may have moved, or the link is wrong."\n  actions={<Button variant="primary">go home</Button>}\n/>' },
		],
		accessibilityNotes: [
			"A <section> labelled by its heading",
			"Heading is h1 by default; pass level={2} inside a page that already has an h1",
			"Never moves focus; actions are native buttons/links",
		],
		compositionPatterns: [
			"Error page: return <ErrorState code={status} title=… actions={…} /> as the page body",
		],
		commonMistakes: [
			"Using ErrorState for an empty section inside a page - use Empty",
		],
	},
	{
		name: "Clamp",
		description: "A text clamping component with expand/collapse functionality.",
		importStatement: 'import { Clamp } from "@f0rbit/ui";',
		props: [
			{ name: "lines", type: "number", default: "3", description: "Maximum number of lines before clamping" },
			{ name: "showMoreText", type: "string", default: '"show more"', description: "Text for expand button" },
			{ name: "showLessText", type: "string", default: '"show less"', description: "Text for collapse button" },
		],
		examples: [
			{
				title: "Basic",
				code: "<Clamp lines={2}>\n  <p>Lorem ipsum dolor sit amet, consectetur adipiscing elit.\n  Sed do eiusmod tempor incididunt ut labore et dolore magna aliqua.\n  Ut enim ad minim veniam, quis nostrud exercitation ullamco.</p>\n</Clamp>",
			},
		],
		accessibilityNotes: [
			"Expand/collapse button is keyboard accessible",
			"Full content is accessible when expanded",
		],
		compositionPatterns: [
			"Description preview: <Clamp lines={3}>{longDescription}</Clamp>",
		],
		commonMistakes: [
			"Using with very short content - button shows when not needed",
			"Using lines={1} - consider truncate utility class instead",
		],
	},
	{
		name: "Chevron",
		description: "An animated chevron icon for expand/collapse indicators.",
		importStatement: 'import { Chevron } from "@f0rbit/ui";',
		props: [
			{ name: "expanded", type: "boolean", default: "false", description: "Whether the chevron is in expanded state" },
			{ name: "facing", type: '"right" | "down"', default: '"right"', description: "Default direction the chevron points" },
			{ name: "size", type: "number | string", default: '"1em"', description: "Size of the chevron" },
		],
		examples: [
			{ title: "Basic", code: "<Chevron />\n<Chevron expanded />" },
			{ title: "Facing Down", code: '<Chevron facing="down" />\n<Chevron facing="down" expanded />' },
		],
		accessibilityNotes: [
			"Decorative - use with proper ARIA on parent element",
			"Rotation animation respects prefers-reduced-motion",
		],
		compositionPatterns: [
			"Custom Collapsible trigger: <div class=\"row\"><span>Section</span><Chevron expanded={isOpen()} /></div>",
			"Tree view: <button onClick={toggle}><Chevron expanded={expanded()} /> {name}</button>",
		],
		commonMistakes: [
			"Using as standalone button - wrap in button with aria-expanded",
		],
	},
	{
		name: "IconClose",
		description: "Lucide glyphs rendered through one shared <svg>: arrows, chevrons, keys, status and action icons. The Icon page lists every one.",
		importStatement: 'import { IconClose, IconSearch, IconArrowRight, IconArrowUpRight, IconCheck, IconCommand } from "@f0rbit/ui";',
		props: [
			{ name: "size", type: "number | string", default: "16", description: "Edge length in px (or any CSS length)" },
			{ name: "label", type: "string", description: "Names the glyph for assistive technology (role=img); without it the glyph is aria-hidden" },
			{ name: "IconBookmark filled", type: "boolean", default: "false", description: "Fill the bookmark glyph with the current colour" },
			{ name: "…svg attrs", type: "JSX.SvgSVGAttributes", description: "class and other svg attributes pass through; class merges onto the base .icon class" },
		],
		examples: [
			{ title: "Basic", code: '<IconClose />\n<IconSearch size={20} />\n<IconBookmark filled />\n<IconPlus /> <IconMinus />\n<IconChevronLeft /> <IconChevronRight /> <IconCalendar /> <IconLink />' },
			{ title: "In a Button", code: '<Button variant="ghost" icon label="bookmark"><IconBookmark /></Button>' },
		],
		accessibilityNotes: [
			"Decorative by default (aria-hidden); put the meaning on the surrounding button's label",
		],
		compositionPatterns: [
			"Icon-only Button: <Button icon label=\"more\"><IconMore /></Button>",
			"Next to text: <Button variant=\"secondary\">open original <IconExternal /></Button>",
		],
		commonMistakes: [
			"Forgetting label on an icon-only Button - the glyph is aria-hidden, so the button would be unnamed",
			"Importing the old internal CloseIcon copies - they were deleted in favour of IconClose",
		],
	},
	{
		name: "Tabs",
		description: "A tabbed interface for organizing content into separate views.",
		importStatement: 'import { Tabs, TabList, Tab, TabPanel } from "@f0rbit/ui";',
		props: [
			{ name: "defaultValue", type: "string", description: "Initial active tab (uncontrolled)" },
			{ name: "value", type: "string", description: "Controlled active tab value; when set, Tabs defers to it (with no onValueChange the selection is frozen)" },
			{ name: "onValueChange", type: "(value: string) => void", description: "Called with the selected tab's value on user selection only (clicks and arrow keys), never on a controlled value write" },
		],
		examples: [
			{
				title: "Basic",
				code: '<Tabs defaultValue="tab1">\n  <TabList>\n    <Tab value="tab1">Tab 1</Tab>\n    <Tab value="tab2">Tab 2</Tab>\n  </TabList>\n  <TabPanel value="tab1">Content 1</TabPanel>\n  <TabPanel value="tab2">Content 2</TabPanel>\n</Tabs>',
			},
		],
		accessibilityNotes: [
			"Arrow keys navigate between tabs",
			"Tab/Shift+Tab moves focus in/out of tab list",
			"Uses proper ARIA roles (tablist, tab, tabpanel)",
			"Active tab indicated via aria-selected",
		],
		compositionPatterns: [
			"In Card: <Card><CardContent><Tabs>...</Tabs></CardContent></Card>",
			"With icons: <Tab value=\"settings\"><SettingsIcon /> Settings</Tab>",
		],
		commonMistakes: [
			"Mismatched Tab value and TabPanel value - content won't show",
			"Using both defaultValue and value - pick controlled or uncontrolled",
			"Putting TabPanel outside of Tabs - context won't work",
		],
	},
	
	{
		name: "Checkbox",
		description: "A checkbox input for boolean or indeterminate selections.",
		importStatement: 'import { Checkbox } from "@f0rbit/ui";',
		props: [
			{ name: "checked", type: "boolean", default: "false", description: "Whether the checkbox is checked" },
			{ name: "indeterminate", type: "boolean", default: "false", description: "Show indeterminate state (partial selection)" },
			{ name: "label", type: "string", description: "Label text displayed next to the checkbox" },
			{ name: "description", type: "string", description: "Description text below the label" },
			{ name: "disabled", type: "boolean", default: "false", description: "Disable the checkbox" },
			{ name: "onChange", type: "() => void", description: "Callback when checkbox is toggled" },
		],
		examples: [
			{ title: "Basic", code: "<Checkbox />" },
			{ title: "With Label", code: '<Checkbox label="Accept terms and conditions" />' },
			{ title: "With Description", code: '<Checkbox label="Email notifications" description="Receive email updates about your account" />' },
		],
		accessibilityNotes: [
			"Label prop creates proper label association automatically",
			"Keyboard accessible - Space to toggle",
			"Indeterminate state announced by screen readers",
		],
		compositionPatterns: [
			"Checkbox group: <div class=\"stack-sm\">{options.map(o => <Checkbox label={o.label} checked={selected.has(o.id)} />)}</div>",
			"Select all: <Checkbox indeterminate={someSelected && !allSelected} checked={allSelected} label=\"Select all\" />",
		],
		commonMistakes: [
			"Using Checkbox without label prop - accessibility issue",
			"Forgetting onChange handler for controlled checkboxes",
		],
	},
	{
		name: "RadioGroup",
		description: "A set of native radio buttons in a fieldset for choosing exactly one option.",
		importStatement: 'import { RadioGroup } from "@f0rbit/ui";',
		props: [
			{ name: "options", type: "readonly RadioOption<T>[]", description: "The choices: { value, label, description?, disabled? }" },
			{ name: "value", type: "T | undefined", description: "The controlled selected value; undefined selects nothing" },
			{ name: "onChange", type: "(value: T) => void", description: "Called with the chosen value when the selection changes" },
			{ name: "label", type: "string", description: "The group's accessible name, rendered as the fieldset legend unless hideLabel is set" },
			{ name: "hideLabel", type: "boolean", default: "false", description: "Hide the legend visually (sr-only); it stays the group's accessible name" },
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
	{
		name: "Slider",
		description: "A native range input for picking a single value or a start–end range with a minimum gap.",
		importStatement: 'import { Slider } from "@f0rbit/ui";',
		props: [
			{ name: "label", type: "string", description: "Accessible name, shown as a visible caption unless hideLabel is set; range thumbs get \"<label> minimum\"/\"<label> maximum\"" },
			{ name: "hideLabel", type: "boolean", default: "false", description: "Hide the caption row (head included); label stays the accessible name" },
			{ name: "value", type: "number | readonly [number, number]", description: "Controlled value; a tuple requires range" },
			{ name: "onChange", type: "(value: number) => void | (value: [number, number]) => void", description: "Fires on every input event with the clamped value" },
			{ name: "range", type: "true", description: "Enables range mode: value becomes a [start, end] tuple" },
			{ name: "minGap", type: "number", default: "0", description: "Range mode: smallest distance between the thumbs" },
			{ name: "min", type: "number", default: "0", description: "Minimum value" },
			{ name: "max", type: "number", default: "100", description: "Maximum value" },
			{ name: "step", type: "number", default: "1", description: "Step size" },
			{ name: "formatValue", type: "(value: number) => string", description: "Shown right-aligned in the label row and used as aria-valuetext" },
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
	{
		name: "Toggle",
		description: "A switch component for toggling between on/off states.",
		importStatement: 'import { Toggle } from "@f0rbit/ui";',
		props: [
			{ name: "checked", type: "boolean", default: "false", description: "Whether the toggle is on" },
			{ name: "label", type: "string", description: "Label text displayed next to the toggle" },
			{ name: "description", type: "string", description: "Description text below the label" },
			{ name: "size", type: '"sm" | "md"', default: '"md"', description: "Toggle size" },
			{ name: "disabled", type: "boolean", default: "false", description: "Disable the toggle" },
			{ name: "onChange", type: "() => void", description: "Callback when toggle is switched" },
		],
		examples: [
			{ title: "Basic", code: "<Toggle />" },
			{ title: "With Label", code: '<Toggle label="Dark mode" />' },
			{ title: "With Description", code: '<Toggle label="Push notifications" description="Receive alerts when someone mentions you" />' },
		],
		accessibilityNotes: [
			"Uses role='switch' for proper screen reader announcement",
			"Space/Enter to toggle",
			"Label prop creates proper association",
		],
		compositionPatterns: [
			"Settings page: <Card><CardContent><div class=\"stack\">{settings.map(s => <Toggle label={s.name} description={s.desc} />)}</div></CardContent></Card>",
		],
		commonMistakes: [
			"Using Toggle without label - accessibility issue",
			"Using Toggle for multi-option selection - use Checkbox or radio instead",
		],
	},
	{
		name: "FormField",
		description: "A wrapper component for form inputs with label, description, and error states.",
		importStatement: 'import { FormField } from "@f0rbit/ui";',
		props: [
			{ name: "label", type: "string", description: "Label text for the field" },
			{ name: "description", type: "string", description: "Helper text below the input" },
			{ name: "error", type: "string", description: "Error message to display" },
			{ name: "required", type: "boolean", default: "false", description: "Show required indicator" },
			{ name: "id", type: "string", description: "ID to associate label with input" },
		],
		examples: [
			{ title: "Basic", code: '<FormField label="Username" id="username">\n  <Input id="username" placeholder="Enter username" />\n</FormField>' },
			{ title: "With Error", code: '<FormField label="Email" error="Invalid email address" id="email">\n  <Input id="email" error />\n</FormField>' },
		],
		accessibilityNotes: [
			"Automatically associates label with input via htmlFor/id",
			"Error messages are linked via aria-describedby",
			"Required indicator shown visually and via aria-required",
		],
		compositionPatterns: [
			"Form layout: <form class=\"stack\"><FormField>...</FormField><FormField>...</FormField><Button variant=\"primary\" type=\"submit\">Submit</Button></form>",
			"With any input type: Works with Input, Textarea, Select",
		],
		commonMistakes: [
			"Mismatched id between FormField and Input - label won't associate",
			"Setting error on FormField but forgetting error prop on Input - visual mismatch",
		],
	},
	{
		name: "FileDrop",
		description: "A compact choose-files row that boxes itself only while a file is dragged over it, with accept, size and count validation.",
		importStatement: 'import { FileDrop } from "@f0rbit/ui";',
		props: [
			{ name: "onFiles", type: "(accepted: File[], rejected: FileRejection[]) => void", description: "Called on drop and on picker change; rejected carries { file, reason: \"type\" | \"size\" | \"count\" }" },
			{ name: "accept", type: "string", description: "Native input accept: comma-separated MIME types (with `*` wildcards) and extensions" },
			{ name: "multiple", type: "boolean", default: "false", description: "Allow several files in one pick or drop" },
			{ name: "maxSize", type: "number", description: "Files larger than this (bytes) are rejected with reason \"size\"" },
			{ name: "maxFiles", type: "number", description: "Files past this many accepted files are rejected with reason \"count\" (first-come-first-served)" },
			{ name: "disabled", type: "boolean", default: "false", description: "Disable the input and ignore drags" },
			{ name: "buttonLabel", type: "string", default: '"Choose files"', description: "Label of the button and the input's accessible name" },
			{ name: "hint", type: "JSX.Element", description: "Faint hint beside the button, e.g. \"or drop .csv here · up to 10 MB\"" },
			{ name: "dropHint", type: "JSX.Element", default: '"release to import"', description: "Replaces the hint while a file is dragged over the row" },
		],
		examples: [
			{ title: "Basic", code: '<FileDrop accept=".csv" onFiles={(accepted) => parse(accepted[0])} hint="or drop .csv here · up to 10 MB" />' },
		],
		accessibilityNotes: [
			"A label wraps a visually hidden native <input type=\"file\"> — the input is the only focusable element and the ring shows on the button span",
			"The visible button is a decorative .btn span inside the label, so clicking it opens the picker",
			"dropHint is announced through aria-live while a file is dragged over the row",
			"No window-wide reveal: all drag listeners live on the row's label",
		],
		commonMistakes: [
			"Putting a real <button> in the row — the row is a label; a nested button would not open the picker",
			"Validating files yourself before onFiles — accept/maxSize/maxFiles already split them for you",
		],
	},
	{
		name: "Timeline",
		description: "A vertical timeline for displaying chronological events.",
		importStatement: 'import { Timeline, type TimelineItem } from "@f0rbit/ui";',
		props: [
			{ name: "items", type: "TimelineItem[]", description: "{ id, title, description?, timestamp?, meta?, tone?, icon?, children?, defaultExpanded? }; children make the title a disclosure" },
		],
		examples: [
			{ title: "Basic", code: '<Timeline items={[\n  { id: 1, title: "Order placed", timestamp: "10:30 AM" },\n  { id: 2, title: "Processing", timestamp: "10:45 AM" },\n  { id: 3, title: "Shipped", timestamp: "2:15 PM" },\n]} />' },
		],
		accessibilityNotes: [
			"Uses list semantics for proper screen reader navigation",
			"Timestamps are properly associated with events",
		],
		compositionPatterns: [
			"Activity log: <Timeline items={activities.map(a => ({ id: a.id, title: a.action, timestamp: formatDate(a.time), description: a.details }))} />",
			"With custom icons: TimelineItem supports icon property",
		],
		commonMistakes: [
			"Large datasets without virtualization - consider pagination",
		],
	},
	{
		name: "TabList",
		description: "Container for Tab components within Tabs.",
		importStatement: 'import { TabList } from "@f0rbit/ui";',
		props: [{ name: "children", type: "JSX.Element", description: "Tab components" }],
		examples: [],
	},
	{
		name: "Tab",
		description: "Individual tab button within TabList.",
		importStatement: 'import { Tab } from "@f0rbit/ui";',
		props: [
			{ name: "value", type: "string", description: "Unique identifier for this tab" },
			{ name: "children", type: "JSX.Element", description: "Tab label content" },
		],
		examples: [],
	},
	{
		name: "TabPanel",
		description: "Content panel shown when its corresponding tab is active.",
		importStatement: 'import { TabPanel } from "@f0rbit/ui";',
		props: [
			{ name: "value", type: "string", description: "Must match a Tab value to associate content" },
			{ name: "children", type: "JSX.Element", description: "Panel content" },
		],
		examples: [],
	},
	{
		name: "ChipInput",
		description: "An input field for managing a collection of string values displayed as removable chips.",
		importStatement: 'import { ChipInput } from "@f0rbit/ui";',
		props: [
			{ name: "value", type: "string[]", description: "Array of chip values" },
			{ name: "onChange", type: "(value: string[]) => void", description: "Callback when chips change" },
			{ name: "transform", type: "(input: string) => string", description: "Transform input before adding (e.g., lowercase)" },
			{ name: "validate", type: "(input: string, current: string[]) => boolean", description: "Validate input before adding" },
			{ name: "allowDuplicates", type: "boolean", default: "false", description: "Allow duplicate chip values" },
			{ name: "addKeys", type: "string[]", default: '["Enter"]', description: "Keys that trigger adding a chip" },
			{ name: "placeholder", type: "string", description: "Placeholder text for the input" },
			{ name: "disabled", type: "boolean", default: "false", description: "Disable the input" },
			{ name: "error", type: "boolean", default: "false", description: "Show error styling" },
		],
		examples: [
			{ title: "Basic", code: '<ChipInput value={tags()} onChange={setTags} placeholder="Add tag..." />' },
			{ title: "With Transform", code: '<ChipInput value={tags()} onChange={setTags} transform={(s) => s.toLowerCase()} />' },
			{ title: "Email Validation", code: '<ChipInput value={emails()} onChange={setEmails} validate={(email) => /^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/.test(email)} />' },
		],
		accessibilityNotes: [
			"Each chip has an accessible remove button with aria-label",
			"Input is keyboard navigable - Enter to add chips",
			"Use with FormField for proper label association",
		],
		compositionPatterns: [
			"With FormField: <FormField label=\"Tags\"><ChipInput value={tags()} onChange={setTags} /></FormField>",
			"Email list: <ChipInput validate={(e) => isValidEmail(e)} placeholder=\"Add email...\" />",
			"Comma-separated: <ChipInput addKeys={[\"Enter\", \",\"]} />",
		],
		commonMistakes: [
			"Forgetting to handle onChange - chips won't update",
			"Using without FormField - missing accessible label",
			"Setting error={true} without visual feedback to user about what's wrong",
		],
	},
	{
		name: "Tree",
		description: "A hierarchical tree view for nested data structures with expand/collapse.",
		importStatement: 'import { Tree, buildTree, type TreeNode, type FlatTreeItem } from "@f0rbit/ui";',
		props: [
			{ name: "nodes", type: "TreeNode[] | TreeNode", description: "Tree node(s) to render" },
			{ name: "renderNode", type: "(node: TreeNode, depth: number, state: TreeNodeState) => JSX.Element", description: "Custom node label rendering; state has reactive expanded, toggle() and childCount" },
			{ name: "renderBody", type: "(node: TreeNode, depth: number, state: TreeNodeState) => JSX.Element", description: "Block zone under the row's header, aligned to the content column (rich/tall rows, e.g. threaded comments)" },
			{ name: "renderActions", type: "(node: TreeNode, depth: number) => JSX.Element", description: "Render action buttons for each node; they reveal on row hover and row focus" },
			{ name: "onRowKey", type: "(rowId: string, event: KeyboardEvent) => boolean", description: "Called when a key is pressed on a focused row, after the interactive-descendant guard; return true to consume the key (e.g. c = copy value, Shift+C = copy path in JsonTree)" },
			{ name: "showGuides", type: "boolean", default: "true", description: "Show tree guide lines" },
			{ name: "defaultExpanded", type: "boolean | string[]", default: "true", description: "Initial expansion state (uncontrolled)" },
			{ name: "expanded", type: "string[]", description: "Controlled expansion state (node IDs)" },
			{ name: "onExpandedChange", type: "(expanded: string[]) => void", description: "Callback when expansion changes" },
			{ name: "emptyMessage", type: "string", default: '"No items"', description: "Message when tree is empty" },
		],
		examples: [
			{ title: "Basic", code: '<Tree nodes={fileTree} />' },
			{ title: "From Flat Data", code: 'const tree = buildTree(flatItems);\n<Tree nodes={tree} />' },
			{ title: "With Actions", code: '<Tree nodes={nodes} renderActions={(node) => <Button variant="secondary" size="sm">Select</Button>} />' },
		],
		accessibilityNotes: [
			"Uses proper ARIA tree roles (tree, treeitem)",
			"Expand/collapse buttons have aria-label",
			"aria-expanded indicates node state",
			"Keyboard navigation supported",
		],
		compositionPatterns: [
			"File browser: <Tree nodes={files} renderNode={(n) => <><FileIcon /> {n.label}</>} />",
			"With actions: <Tree renderActions={(node) => <Dropdown>...</Dropdown>} />",
			"Controlled: <Tree expanded={expanded()} onExpandedChange={setExpanded} />",
			"Threaded discussion: <Tree renderBody={(node, d, state) => <div><p>{node.data.text}</p>{!state.expanded && state.childCount > 0 && <p>{state.childCount} replies hidden</p>}</div>} />",
		],
		commonMistakes: [
			"Using both defaultExpanded and expanded - pick controlled or uncontrolled",
			"Forgetting unique IDs for nodes - expansion won't work correctly",
			"Deep nesting without guides - use showGuides={true} for clarity",
		],
	},
	{
		name: "MultiSelect",
		description: "A dropdown for selecting multiple items from a list with searchable dropdown.",
		importStatement: 'import { MultiSelect, type MultiSelectOption } from "@f0rbit/ui";',
		props: [
			{ name: "options", type: "MultiSelectOption[]", description: "Available options to select from" },
			{ name: "value", type: "T[]", description: "Array of selected values" },
			{ name: "onChange", type: "(value: T[]) => void", description: "Callback when selection changes" },
			{ name: "placeholder", type: "string", default: '"Nothing selected"', description: "Placeholder when empty" },
			{ name: "addLabel", type: "string", default: '"Add"', description: "Label for the add button" },
			{ name: "doneLabel", type: "string", default: '"Done"', description: "Label for the done button" },
			{ name: "emptyMessage", type: "string", default: '"No options available"', description: "Message when no options match" },
			{ name: "searchable", type: "boolean", default: "false", description: "Enable search filtering" },
			{ name: "searchPlaceholder", type: "string", default: '"Search..."', description: "Search input placeholder" },
			{ name: "max", type: "number", description: "Maximum number of selections" },
			{ name: "disabled", type: "boolean", default: "false", description: "Disable the select" },
			{ name: "value", type: "string | string[]", description: "Selected value: marks the matching option selected on the server, synced to .value on the client (string[] with multiple)" },
			{ name: "renderBadge", type: "(option: MultiSelectOption) => JSX.Element", description: "Custom badge rendering" },
			{ name: "renderOption", type: "(option: MultiSelectOption) => JSX.Element", description: "Custom option rendering" },
		],
		examples: [
			{ title: "Basic", code: '<MultiSelect options={options} value={selected()} onChange={setSelected} />' },
			{ title: "Searchable", code: '<MultiSelect options={options} value={selected()} onChange={setSelected} searchable />' },
			{ title: "With Max", code: '<MultiSelect options={options} value={selected()} onChange={setSelected} max={3} />' },
		],
		accessibilityNotes: [
			"Uses listbox role with aria-multiselectable",
			"Keyboard navigation with arrow keys",
			"Escape closes dropdown",
			"Selected items have accessible remove buttons",
		],
		compositionPatterns: [
			"Tag assignment: <MultiSelect options={tags} searchable placeholder=\"Add tags...\" />",
			"Role picker: <MultiSelect options={roles} max={3} addLabel=\"Assign\" />",
			"Custom badges: <MultiSelect renderBadge={(opt) => <Badge variant=\"accent\">{opt.label}</Badge>} />",
		],
		commonMistakes: [
			"Forgetting onChange handler - selections won't persist",
			"Not providing unique values in options - selection tracking breaks",
			"Using max without communicating limit to user",
		],
	},
	{
		name: "Banner",
		description: "A tone-tinted message strip with a title, a soft body, actions and an optional dismiss.",
		importStatement: 'import { Banner } from "@f0rbit/ui";',
		props: [
			{ name: "tone", type: '"info" | "success" | "warning" | "error" | "neutral"', default: '"neutral"', description: "Colour tone of the edge, title, body and actions" },
			{ name: "title", type: "JSX.Element", description: "Bold first line" },
			{ name: "actions", type: "JSX.Element", description: 'Buttons; they inherit the tone, so use variant="primary" for the tinted action' },
			{ name: "onDismiss", type: "() => void", description: "Renders a tone-coloured dismiss button when set" },
			{ name: "dismissLabel", type: "string", default: '"Dismiss"', description: "Accessible name of the dismiss button" },
			{ name: "size", type: '"md" | "compact"', default: '"md"', description: "Compact drops the body spacing for one-line notices" },
			{ name: "children", type: "JSX.Element", description: "Body text, a soft 70% tone mix" },
		],
		examples: [
			{ title: "Basic", code: "import { Banner, Button } from \"@f0rbit/ui\";\n\n<Banner\n  tone=\"warning\"\n  title=\"CI never reported back\"\n  actions={<Button variant=\"primary\" size=\"sm\">Open workflow</Button>}\n>\n  Check the workflow run, then wait or cancel.\n</Banner>" },
		],
	},
	{
		name: "Toaster",
		description: "Transient notifications, raised with toast() and rendered by one Toaster.",
		importStatement: 'import { Toaster } from "@f0rbit/ui";',
		props: [
			{ name: "label", type: "string", default: '"Notifications"', description: "Accessible name of the notification region" },
			{ name: "toast(options)", type: "(options: ToastOptions) => string | undefined", description: "Raises a toast and returns its id" },
			{ name: "options.tone", type: '"info" | "success" | "warning" | "error" | "neutral"', default: '"neutral"', description: "Tone" },
			{ name: "options.title", type: "string", description: "First line" },
			{ name: "options.body", type: "string", description: "Optional second line" },
			{ name: "options.action", type: "{ label: string; onClick: () => void }", description: "One action button" },
			{ name: "options.duration", type: "number", default: "5000", description: "Milliseconds before auto-dismiss; 0 keeps it until dismissed" },
			{ name: "toastPromise(promise, options)", type: "<T>(promise: Promise<T>, options: ToastPromiseOptions<T>) => string | undefined", description: "Raises one toast that tracks the promise: loading (neutral, with a Spinner, never auto-dismisses) swaps to the success or error message on settle, same id, then the duration timer starts. A no-op on the server" },
			{ name: "promise options.loading", type: "string | Omit<ToastOptions, \"tone\" | \"duration\">", description: "Shown while the promise is in flight" },
			{ name: "promise options.success", type: "string | Omit<ToastOptions, \"tone\"> | ((value: T) => string | Omit<ToastOptions, \"tone\">)", description: "Shown when the promise resolves; tone success" },
			{ name: "promise options.error", type: "string | Omit<ToastOptions, \"tone\"> | ((error: unknown) => string | Omit<ToastOptions, \"tone\">)", description: "Shown when the promise rejects; tone error" },
			{ name: "dismissToast(id)", type: "(id: string) => void", description: "Dismisses a toast by id" },
		],
		examples: [
			{ title: "Basic", code: "import { Toaster, toast } from \"@f0rbit/ui\";\n\n// once, near the root of the app\n<Toaster />\n\n// anywhere\ntoast({ tone: \"success\", title: \"Saved\", body: \"Settings updated.\" });" },
			{ title: "A promise", code: "import { Toaster, toastPromise } from \"@f0rbit/ui\";\n\ntoastPromise(saveSettings(), {\n  loading: \"Saving…\",\n  success: \"Saved\",\n  error: (err) => ({ title: \"Couldn't save\", body: describe(err) }),\n});" },
		],
		accessibilityNotes: [
			"The Toaster is a labelled live region, so new toasts are announced",
			"Every toast has a dismiss button, and sticky toasts (`duration: 0`) never disappear on their own",
			"A toastPromise item announces once per phase (loading, success, error)",
		],
	},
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
			{ name: "tone", type: '"default" | "destructive"', default: '"default"', description: 'destructive renders the confirm button as variant="secondary" tone="error"' },
			{ name: "onConfirm", type: "() => void | Promise<void>", description: "Runs on confirm; the confirm button shows its loading state while the promise is in flight. A rejection shows an inline error (errorMessage) and keeps the dialog open so Confirm retries" },
			{ name: "errorMessage", type: "(error: unknown) => JSX.Element", default: '"That didn\'t work. Try again."', description: "Renders the inline error in the dialog body (role=alert) when onConfirm rejects" },
			{ name: "onCancel", type: "() => void", description: "Runs on Cancel or Escape" },
			{ name: "children", type: "JSX.Element", description: "Body content after the description and before the error region. While passed, Enter in a single-line text input inside it confirms (ignored while pending or confirmDisabled)" },
			{ name: "initialFocus", type: 'ModalInitialFocus', default: "the Cancel button", description: 'Where focus lands on open: "dialog" or a function returning an element' },
			{ name: "retryFocus", type: "() => HTMLElement | undefined", default: "the Confirm button", description: "Focus target after a failed attempt; focus waits until the target is enabled" },
			{ name: "confirmDisabled", type: "boolean", default: "false", description: "Disables Confirm; the click and Enter paths both honour it" },
		],
		examples: [
			{ title: "Imperative confirm", code: "import { AlertDialogHost, confirmDialog } from \"@f0rbit/ui\";\n\n// once, near the root of the app\n<AlertDialogHost />\n\n// anywhere\nconst confirmed = await confirmDialog({ title: \"Deploy to production?\" });" },
		],
		accessibilityNotes: [
			"role='alertdialog', aria-labelledby the title, aria-describedby the description",
			"The scrim never closes it and there is no close button — the ways out are the buttons and Escape",
			"Escape cancels; focus returns to the opener",
			"Focus lands on the Cancel button on open, so Enter takes the safe path",
			"A rejected onConfirm renders a role=alert error in the body and re-enables Confirm as the retry",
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
	{
		name: "Tooltip",
		description: "A short hint shown on hover and focus, linked to its trigger with aria-describedby. The open bubble renders in the top layer and flips or shifts to stay inside the viewport.",
		importStatement: 'import { Tooltip } from "@f0rbit/ui";',
		props: [
			{ name: "content", type: "JSX.Element", description: "The hint" },
			{ name: "children", type: "JSX.Element", description: "The trigger; its first element gets aria-describedby" },
			{ name: "placement", type: '"top" | "bottom"', default: '"top"', description: "Preferred side of the trigger; the bubble flips to the other side and shifts inward when it would leave the viewport" },
		],
		examples: [
			{ title: "Basic", code: "import { Tooltip, Button } from \"@f0rbit/ui\";\n\n<Tooltip content=\"Copies the run id\">\n  <Button variant=\"secondary\">Copy</Button>\n</Tooltip>" },
		],
	},
	{
		name: "Popover",
		description: "A click-opened floating panel for interactive content.",
		importStatement: 'import { Popover } from "@f0rbit/ui";',
		props: [
			{ name: "trigger", type: "(props: PopoverTriggerProps) => JSX.Element", description: "Renders the trigger; spread the props onto it (ref, onClick, aria-*)" },
			{ name: "label", type: "string", description: "Accessible name of the panel" },
			{ name: "placement", type: '"bottom-start" | "bottom-end" | "top-start" | "top-end"', default: '"bottom-start"', description: "Panel position" },
			{ name: "avoidCollisions", type: "boolean", default: "true", description: "Flip to the other side and shift the panel at the viewport edge (default true); false keeps the exact preferred placement — the panel still renders in the top layer" },
			{ name: "open", type: "boolean", description: "Controlled open state" },
			{ name: "onOpenChange", type: "(open: boolean) => void", description: "Called when the popover opens or closes" },
			{ name: "focusOnOpen", type: "boolean", default: "true", description: "Move focus into the panel on open; false keeps focus where it is (a selection-driven panel)" },
			{ name: "children", type: "JSX.Element", description: "Panel content" },
		],
		examples: [
			{ title: "Basic", code: "import { Popover, Button } from \"@f0rbit/ui\";\n\n<Popover label=\"Run details\" trigger={(trigger) => <Button variant=\"secondary\" {...trigger}>Details</Button>}>\n  <p>Started 2 minutes ago by CI.</p>\n</Popover>" },
		],
	},
	{
		name: "DatePicker",
		description: "An ISO date field (YYYY-MM-DD) with an icon trigger that opens an anchored Calendar — the panel is the exported Calendar component. Paging keeps the panel's side, so the month never moves under the pointer.",
		importStatement: 'import { DatePicker, type IsoDate } from "@f0rbit/ui";',
		props: [
			{ name: "label", type: "string", description: "Accessible name of the entry input and the panel, shown as a visible caption unless hideLabel is set" },
			{ name: "hideLabel", type: "boolean", default: "false", description: "Hide the visible caption; label stays the accessible name, for dense rows and tables" },
			{ name: "value", type: "IsoDate | null", description: "Selected date (controlled); omit or null for no selection" },
			{ name: "onChange", type: "(iso: IsoDate) => void", description: "Called with a valid, selectable ISO date — from the calendar, a committed entry or Enter" },
			{ name: "today", type: "IsoDate", description: "Today, passed in — the component never reads the clock" },
			{ name: "min", type: "IsoDate", description: "Earliest selectable date" },
			{ name: "max", type: "IsoDate", description: "Latest selectable date" },
			{ name: "isDateDisabled", type: "(iso: IsoDate) => boolean", description: "Predicate over selectable dates" },
			{ name: "locale", type: "string", default: '"en-US"', description: "BCP 47 tag for month/weekday names; fixed default so SSR and hydration agree" },
			{ name: "weekStartsOn", type: "0–6", default: "1", description: "First day of the week (0 = Sunday … 6 = Saturday)" },
		],
		examples: [
			{ title: "Basic", code: '<DatePicker label="release date" value="2026-12-18" today="2026-12-14" onChange={setRelease} />' },
		],
		accessibilityNotes: [
			"A text input (aria-haspopup=dialog) plus an icon trigger; the panel is role=dialog named by label",
			"Escape inside a Modal closes only the panel; a second Escape closes the Modal. Focus returns to the trigger",
			"An invalid typed date keeps the previous value on blur",
			"The panel opens with keepSide: paging between 4–6-row months never flips the panel",
		],
		commonMistakes: [
			"Passing a Date object — dates are YYYY-MM-DD strings (IsoDate)",
			"Omitting today — it is required, since the component never reads the clock",
		],
	},
	{
		name: "Calendar",
		description: "A month grid of selectable days — the panel DatePicker opens, exported on its own. Shows only the month's own weeks (4–6 rows).",
		importStatement: 'import { Calendar } from "@f0rbit/ui";',
		props: [
			{ name: "value", type: "IsoDate | null", description: "Selected date (controlled); omit or null for no selection" },
			{ name: "onChange", type: "(iso: IsoDate) => void", description: "Called when a selectable day is picked" },
			{ name: "today", type: "IsoDate", description: "Today, passed in — the component never reads the clock" },
			{ name: "min", type: "IsoDate", description: "Earliest selectable date" },
			{ name: "max", type: "IsoDate", description: "Latest selectable date" },
			{ name: "isDateDisabled", type: "(iso: IsoDate) => boolean", description: "Predicate over selectable dates" },
			{ name: "locale", type: "string", default: '"en-US"', description: "BCP 47 tag for month/weekday names" },
			{ name: "weekStartsOn", type: "0–6", default: "1", description: "First day of the week; shifts headers and the grid together" },
		],
		examples: [
			{ title: "Basic", code: '<Calendar value="2026-12-18" today="2026-12-14" onChange={setRelease} />' },
		],
		accessibilityNotes: [
			"role=grid with roving focus: one tab stop, the focused day keeps it",
			"Arrows move ±1 day / ±7 days; PageUp/PageDown ±1 month; Shift+PageUp/PageDown ±1 year; Home/End jump to the week's bounds",
			"Disabled days are never arrow-key targets; the chevron buttons page the month",
			"An external value change does not move the visible month",
		],
		commonMistakes: [
			"Passing a Date object — dates are YYYY-MM-DD strings (IsoDate)",
			"Omitting today — it is required, since the component never reads the clock",
		],
	},
	{
		name: "StatStrip",
		description: "Stats joined into one bordered strip with hairlines between cells.",
		importStatement: 'import { StatStrip } from "@f0rbit/ui";',
		props: [
			{ name: "items", type: "StatProps[]", description: "One cell per item ({ value, label, delta? }); or pass <Stat>s as children" },
			{ name: "columns", type: "number", default: "4", description: "Cells per row at full width; at most 2 on screens ≤ 640px. A short last row stretches to fill" },
			{ name: "label", type: "string", description: "Accessible name of the group (role=\"group\")" },
		],
		examples: [
			{ title: "Basic", code: "import { StatStrip } from \"@f0rbit/ui\";\n\n<StatStrip\n  label=\"last 24h\"\n  items={[\n    { value: \"1,204\", label: \"requests\", delta: { value: \"+12%\", tone: \"success\", direction: \"up\" } },\n    { value: \"3\", label: \"errors\", delta: { value: \"+2\", tone: \"error\", direction: \"up\" } },\n    { value: \"182ms\", label: \"p95\" },\n    { value: \"99.9%\", label: \"uptime\" },\n  ]}\n/>" },
		],
		accessibilityNotes: [
			"Renders role=\"group\" named by label",
			"Delta arrows are aria-hidden: write the direction into the delta value if it matters",
		],
	},
	{
		name: "SegmentedControl",
		description: "A compact single-choice switch, as radios or as a nav of links.",
		importStatement: 'import { SegmentedControl } from "@f0rbit/ui";',
		props: [
			{ name: "items", type: "SegmentedItem[]", description: "{ value, label?, count?, href?, disabled?, attrs? }; attrs are extra attributes on the item's <a>/<button> (class is appended)" },
			{ name: "value", type: "string", description: "Selected value" },
			{ name: "onChange", type: "(value: string) => void", description: "Called with the new value" },
			{ name: "size", type: '"sm" | "md"', default: '"md"', description: "Size" },
			{ name: "label", type: "string", description: "Accessible name of the radiogroup or nav" },
		],
		examples: [
			{ title: "Basic", code: "import { SegmentedControl } from \"@f0rbit/ui\";\n\n<SegmentedControl\n  label=\"Range\"\n  value={range()}\n  onChange={setRange}\n  items={[{ value: \"day\" }, { value: \"week\" }, { value: \"month\", count: 3 }]}\n/>" },
		],
	},
	{
		name: "PageHeader",
		description: "A page title with description, meta, actions and an optional breadcrumb.",
		importStatement: 'import { PageHeader } from "@f0rbit/ui";',
		props: [
			{ name: "title", type: "JSX.Element", description: "The heading" },
			{ name: "description", type: "JSX.Element", description: "One line under the title" },
			{ name: "meta", type: "JSX.Element", description: "Inline beside the title, e.g. a status badge" },
			{ name: "actions", type: "JSX.Element", description: "Right-aligned controls" },
			{ name: "breadcrumb", type: "JSX.Element", description: "Rendered above the title" },
			{ name: "level", type: "1 | 2", default: "1", description: "Heading level" },
			{ name: "actionsAlign", type: '"end" | "center" | "start"', default: '"end"', description: "Where actions sit against the title block: end = bottom line, center = the title row, start = top" },
		],
		examples: [
			{ title: "Actions on the title row", code: "<PageHeader\n  title=\"run 41\"\n  description=\"deploy · production\"\n  actionsAlign=\"center\"\n  actions={<Button variant=\"secondary\">Cancel</Button>}\n/>" },
			{ title: "Basic", code: "import { PageHeader, Button } from \"@f0rbit/ui\";\n\n<PageHeader\n  title=\"pipelines\"\n  description=\"Every run for this project, newest first.\"\n  actions={<Button variant=\"primary\">New run</Button>}\n/>" },
		],
	},
	{
		name: "Section",
		description: "A titled block of a page with optional actions and an empty state.",
		importStatement: 'import { Section } from "@f0rbit/ui";',
		props: [
			{ name: "title", type: "JSX.Element", description: "Section heading" },
			{ name: "description", type: "JSX.Element", description: "Quiet line under the title" },
			{ name: "actions", type: "JSX.Element", description: "Right-aligned controls" },
			{ name: "empty", type: "JSX.Element", description: "Shown when children resolve to nothing" },
			{ name: "hideWhenEmpty", type: "boolean", default: "false", description: "Render nothing when children are empty" },
			{ name: "level", type: "2 | 3 | 4", default: "2", description: "Heading level" },
		],
		examples: [
			{ title: "Basic", code: "import { Section } from \"@f0rbit/ui\";\n\n<Section title=\"Approvals\" empty=\"Nothing waiting on you.\">\n  {approvals().map((a) => <ApprovalRow approval={a} />)}\n</Section>" },
		],
	},
	{
		name: "Fieldset",
		description: "A bordered group of related fields with a legend on its top edge.",
		importStatement: 'import { Fieldset } from "@f0rbit/ui";',
		props: [
			{ name: "legend", type: "JSX.Element", description: "Sits on the top border" },
			{ name: "description", type: "JSX.Element", description: "Quiet note beside the legend" },
			{ name: "count", type: "number", description: "Count beside the legend, as a small Badge" },
			{ name: "highlighted", type: "boolean", default: "false", description: "Accent border for the section that needs attention" },
		],
		examples: [
			{ title: "Basic", code: "import { Fieldset, FormField, Input } from \"@f0rbit/ui\";\n\n<Fieldset legend=\"deploy targets\" count={2}>\n  <FormField label=\"Repository\"><Input /></FormField>\n</Fieldset>" },
		],
	},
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
			{ title: "Basic", code: "<Separator />" },
			{ title: "Labelled", code: "<Separator>or</Separator>" },
			{ title: "Vertical", code: '<Separator orientation="vertical" />' },
		],
		accessibilityNotes: [
			'Decorative by default: role="none" + aria-hidden="true", screen readers skip it',
			'decorative={false} renders role="separator" with aria-orientation',
		],
		compositionPatterns: [
			"Between sign-in / sign-up buttons: <Separator>or</Separator>",
			'In flex toolbars between button groups: <Separator orientation="vertical" />',
		],
		commonMistakes: ["Passing children to a vertical separator (compile error) - labels are horizontal-only"],
	},
	{
		name: "Toolbar",
		description: "A labelled container of controls with one tab stop: arrow keys move focus between the toolbar's entries (APG toolbar pattern).",
		importStatement: 'import { Toolbar, ToolbarSeparator } from "@f0rbit/ui";',
		props: [
			{ name: "label", type: "string", description: "Accessible name for the toolbar; required by the APG toolbar pattern" },
			{ name: "orientation", type: '"horizontal" | "vertical"', default: '"horizontal"', description: "vertical lays the entries out in a column and moves focus with Up/Down" },
			{ name: "children", type: "JSX.Element", description: "The entries: Buttons, links, Dropdown triggers — ToolbarSeparator between groups" },
		],
		examples: [
			{ title: "Basic", code: '<Toolbar label="Format">\n  <Button variant="ghost">bold</Button>\n  <ToolbarSeparator />\n  <Dropdown trigger={(p) => <Button variant="secondary" {...p}>more</Button>}>…</Dropdown>\n</Toolbar>' },
		],
		accessibilityNotes: [
			"A single tab stop: the first enabled entry keeps its natural tabbability, every other entry gets tabindex -1 and focus moves with the arrows (roving)",
			"Arrows wrap and skip disabled items; Home/End jump to the ends",
			"A horizontal toolbar ignores Up/Down, so a Dropdown trigger opens its menu on ArrowDown",
			"Arrow keys typed in text inputs inside the toolbar are left alone",
			"Menu items inside an open panel never take the toolbar's tab stop",
		],
		compositionPatterns: [
			"With Dropdown: <Dropdown trigger={(p) => <Button variant=\"secondary\" {...p}>more</Button>}>…</Dropdown> inside the toolbar",
			"Groups: put a ToolbarSeparator between button groups",
		],
		commonMistakes: [
			"Forgetting label — the toolbar pattern requires an accessible name",
			"Expecting Tab to move between entries — Tab enters and leaves the toolbar; arrows move inside it",
		],
	},
	{
		name: "Splitter",
		description: "Two resizable panes around a 6px gutter bar, with pointer drag and full keyboard support.",
		importStatement: 'import { Splitter } from "@f0rbit/ui";',
		props: [
			{ name: "start", type: "JSXElement", description: "First (resizable) pane content" },
			{ name: "end", type: "JSXElement", description: "Second pane content" },
			{ name: "label", type: "string", description: "Accessible name for the separator" },
			{ name: "value", type: "number", description: "First pane percentage, controlled. Omit to use defaultValue" },
			{ name: "onChange", type: "(value: number) => void", description: "Called with the clamped value on drag and every key move" },
			{ name: "defaultValue", type: "number", default: "50", description: "Initial percentage when uncontrolled" },
			{ name: "orientation", type: '"horizontal" | "vertical"', default: '"horizontal"', description: "horizontal = side-by-side panes with a vertical gutter; vertical = the block-axis variant" },
			{ name: "min", type: "number", default: "0", description: "Smallest first-pane percentage" },
			{ name: "max", type: "number", default: "100", description: "Largest first-pane percentage" },
			{ name: "measure", type: "(element: HTMLElement) => DOMRect", description: "Measure hook for the container rect; tests inject a fake" },
		],
		examples: [
			{ title: "Basic", code: '<Splitter label="editor" start={<div>editor</div>} end={<div>preview</div>} value={split()} onChange={setSplit} />' },
		],
		accessibilityNotes: [
			"The gutter is a focusable role=separator with aria-valuenow/min/max (and aria-controls on the start pane)",
			"The --focus edges on the gutter are the focus indicator (no outline ring)",
			"Arrows move ±2% (Shift ±10%); Home/End jump to the bounds; Enter collapses to min and restores the previous value",
			"Pointer capture is released on pointercancel, so an interrupted drag never sticks",
		],
		commonMistakes: [
			"Not wiring onChange in controlled use — the panes then never move",
			"Expecting a frame around the splitter — the root is frameless; pane content brings its own chrome",
			"The root fills its parent's block size — give the surrounding frame a height.",
		],
	},
	{
		name: "KeyValue",
		description: "A definition list of labelled values, from items or KeyValueRow children.",
		importStatement: 'import { KeyValue } from "@f0rbit/ui";',
		props: [
			{ name: "items", type: "KeyValueItem[]", description: "{ label, value, mono? } rows" },
			{ name: "bare", type: "boolean", default: "false", description: "Drop the border and padding, e.g. inside a Card" },
			{ name: "children", type: "JSX.Element", description: "KeyValueRow elements (or dt/dd pairs) instead of items" },
		],
		examples: [
			{ title: "Basic", code: "import { KeyValue } from \"@f0rbit/ui\";\n\n<KeyValue\n  items={[\n    { label: \"commit\", value: \"3f2c9ab\", mono: true },\n    { label: \"started\", value: \"2 minutes ago\" },\n  ]}\n/>" },
		],
	},
	{
		name: "ListRow",
		description: "A row with leading, title, subtitle and trailing slots, optionally a whole-row link.",
		importStatement: 'import { ListRow } from "@f0rbit/ui";',
		props: [
			{ name: "title", type: "JSX.Element", description: "Main line" },
			{ name: "subtitle", type: "JSX.Element", description: "Quiet second line" },
			{ name: "leading", type: "JSX.Element", description: "Icon or avatar" },
			{ name: "trailing", type: "JSX.Element", description: "Sits above the row's hit area, so it may hold its own buttons" },
			{ name: "titleLines", type: "1 | 2 | 3", description: "Clamps the title (link, button or plain) to this many lines" },
			{ name: "leadingAlign", type: '"center" | "first-line"', default: '"center"', description: "center centres the leading mark on the row; first-line keeps it on the title's first line" },
			{ name: "trailingAlign", type: '"center" | "start"', default: '"center"', description: "center centres the trailing on the row; start pins it to the title's first line, above the subtitle" },
			{ name: "href", type: "string", description: "Title becomes a link whose hit area covers the row" },
			{ name: "onClick", type: "(e: MouseEvent) => void", description: "Title becomes a button covering the row (ignored with href)" },
			{ name: "selected", type: "boolean", default: "false", description: "Selected styling" },
		],
		examples: [
			{ title: "Basic", code: "import { ListRow, Badge } from \"@f0rbit/ui\";\n\n<ListRow title=\"run_7f3a\" subtitle=\"deployed 2m ago\" href=\"/runs/7f3a\" trailing={<Badge>prod</Badge>} />" },
		],
	},
	{
		name: "ListRowGroup",
		description: "A bordered group of ListRows with hairline dividers between them.",
		importStatement: 'import { ListRow, ListRowGroup } from "@f0rbit/ui";',
		props: [{ name: "children", type: "JSX.Element", description: "ListRow elements, each optionally wrapped in a plain div" }],
		examples: [
			{ title: "Basic", code: "import { ListRow, ListRowGroup } from \"@f0rbit/ui\";\n\n<ListRowGroup>\n  <ListRow title=\"Row one\" subtitle=\"first\" />\n  <ListRow title=\"Row two\" />\n</ListRowGroup>" },
		],
	},
	{
		name: "DataTable",
		description: "A typed table with aligned numeric columns, sortable headers, row selection, virtual scrolling, an empty state and clickable rows.",
		importStatement: 'import { DataTable, type DataTableSort } from "@f0rbit/ui";',
		props: [
			{ name: "columns", type: "DataTableColumn<T>[]", description: "{ key, header, label?, align?, numeric?, width?, render?, sortable?, sortValue? }" },
			{ name: "rows", type: "T[]", description: "Data" },
			{ name: "rowKey", type: "(row: T, index: number) => string", description: "Stable key per row; also keys selection" },
			{ name: "empty", type: "JSX.Element", description: "Shown when rows is empty" },
			{ name: "onRowClick", type: "(row: T, index: number) => void", description: "Makes rows clickable (and keyboard-operable); in virtual mode also enables arrow/Home/End/PageUp/PageDown row navigation" },
			{ name: "label", type: "string", description: "Accessible name of the table" },
			{ name: "sort", type: "DataTableSort | null", description: "Controlled sort state; passing it (even null) makes header clicks report-only" },
			{ name: "defaultSort", type: "DataTableSort | null", description: "Uncontrolled initial sort, e.g. { key: \"duration\", direction: \"descending\" }" },
			{ name: "onSortChange", type: "(sort: DataTableSort) => void", description: "Fires after every header activation with the next state (unsorted, then ascending, then descending)" },
			{ name: "manualSort", type: "boolean", default: "false", description: "Rows are already sorted (server-side); headers still show the state and fire onSortChange, but rows are never reordered" },
			{ name: "selectable", type: "boolean", default: "false", description: "Leading checkbox column with hover/focus reveal and a role=status count line" },
			{ name: "selected", type: "string[]", description: "Controlled selection (rowKey values); passing it makes checkbox clicks report-only" },
			{ name: "defaultSelected", type: "string[]", description: "Uncontrolled initial selection" },
			{ name: "onSelectedChange", type: "(keys: string[]) => void", description: "Fires with the full key list after every toggle, shift-range or select-all" },
			{ name: "rowLabel", type: "(row: T, index: number) => string", description: "Row checkbox label \"Select {rowLabel}\"; defaults to the rowKey value" },
			{ name: "isRowSelectable", type: "(row: T) => boolean", description: "Rows returning false render a disabled checkbox and are skipped by select-all" },
			{ name: "selectionText", type: "(selected: number, total: number) => string", description: "Both count-line strings; default \"N selected\" (or \"Total rows\" at zero). Override for i18n or nouns, e.g. \"4 of 20 runs selected\"" },
			{ name: "virtual", type: "{ height: number; rowHeight: number; overscan?: number }", description: "Fixed-height windowed scrolling; heights in px. Rows must not wrap (rowHeight is exact) and the narrow-container card layout is off" },
		],
		examples: [
			{ title: "Basic", code: "import { DataTable } from \"@f0rbit/ui\";\n\n<DataTable\n  label=\"Runs\"\n  rows={runs()}\n  rowKey={(run) => run.id}\n  columns={[\n    { key: \"id\", header: \"run\" },\n    { key: \"duration\", header: \"seconds\", numeric: true },\n  ]}\n/>" },
			{ title: "Sorting", code: "<DataTable\n  label=\"Runs\"\n  rows={runs()}\n  rowKey={(run) => run.id}\n  defaultSort={{ key: \"duration\", direction: \"descending\" }}\n  columns={[\n    { key: \"id\", header: \"run\", sortable: true },\n    { key: \"duration\", header: \"seconds\", numeric: true, sortable: true, sortValue: (run) => run.durationMs },\n  ]}\n/>" },
			{ title: "Selection", code: "<DataTable\n  label=\"Runs\"\n  rows={runs()}\n  rowKey={(run) => run.id}\n  columns={columns}\n  selectable\n  selectionText={(selected, total) => (selected > 0 ? `${selected} of ${total} runs selected` : `${total} runs`)}\n  onSelectedChange={setSelected}\n/>" },
			{ title: "Virtual", code: "<DataTable\n  label=\"Runs\"\n  rows={tenThousandRuns()}\n  rowKey={(run) => run.id}\n  columns={columns}\n  virtual={{ height: 320, rowHeight: 36 }}\n/>" },
		],
		accessibilityNotes: [
			"Sortable headers are full-cell buttons carrying aria-sort (ascending/descending on the sorted th only); the inactive up and down arrow pair is decorative (owner decision, 2026-12-18) and the icons are aria-hidden",
			"Row checkboxes are native inputs labelled \"Select {rowLabel}\"; the header select-all is tri-state through the native indeterminate property",
			"The count line is a role=status live region: each change announces \"3 selected\" once, so shift-range and select-all are a single summary",
			"Selection boxes fade with opacity only (never visibility/display/inert), so keyboard users reach every checkbox in row order; under (hover: none) the header select-all box stays visible as the touch entry point",
			"Virtual mode keeps a native table: aria-rowcount on the table, aria-rowindex per row, and a sticky header inside the scroller",
		],
		commonMistakes: [
			"Letting cells wrap in virtual mode — row heights must match rowHeight exactly or the window drifts out of sync with the scroll position",
			"Passing sort together with expecting clicks to reorder — a controlled sort (or manualSort) never reorders rows; reorder them yourself from onSortChange",
			"Relying on hover to discover selection on touch — row boxes reveal on focus or once anything is selected; the always-visible header select-all is the touch entry point",
			"Expecting aria-selected on rows — selection state lives on the row checkbox, and the selected look on .data-table-row-selected (aria-selected is invalid on plain table rows)",
		],
	},
	{
		name: "CodeBlock",
		description: "A monospace code surface with a copy button.",
		importStatement: 'import { CodeBlock } from "@f0rbit/ui";',
		props: [
			{ name: "code", type: "string", description: "The text" },
			{ name: "language", type: "string", description: "Shown as a label" },
			{ name: "copy", type: "boolean", default: "true", description: "Show the copy button" },
			{ name: "clipboard", type: "(text: string) => Promise<void>", description: "Clipboard writer; defaults to navigator.clipboard.writeText" },
			{ name: "copiedDuration", type: "number", default: "1500", description: 'How long the button reads "copied", in ms' },
		],
		examples: [
			{ title: "Basic", code: "import { CodeBlock } from \"@f0rbit/ui\";\n\n<CodeBlock language=\"bash\" code=\"bun add @f0rbit/ui\" />" },
		],
	},
	{
		name: "Skeleton",
		description: "Placeholder bars, lines or rows shown while content loads.",
		importStatement: 'import { Skeleton } from "@f0rbit/ui";',
		props: [
			{ name: "lines", type: "number", description: "Text-line placeholders; the last is shorter" },
			{ name: "rows", type: "number", description: "Row-height blocks" },
			{ name: "width", type: "string", description: "Width of a single bar" },
			{ name: "height", type: "string", description: "Height of a single bar" },
			{ name: "label", type: "string", default: '"Loading"', description: "Accessible name announced while loading" },
		],
		examples: [
			{ title: "Basic", code: "import { Skeleton } from \"@f0rbit/ui\";\n\n<Show when={data()} fallback={<Skeleton lines={3} />}>...</Show>" },
		],
	},
	{
		name: "Breadcrumb",
		description: "A nav trail of links ending at the current page.",
		importStatement: 'import { Breadcrumb } from "@f0rbit/ui";',
		props: [
			{ name: "items", type: "BreadcrumbItem[]", description: "{ label, href? }; the last item is the current page" },
			{ name: "label", type: "string", default: '"Breadcrumb"', description: "Accessible name of the nav" },
		],
		examples: [
			{ title: "Basic", code: "import { Breadcrumb } from \"@f0rbit/ui\";\n\n<Breadcrumb items={[{ label: \"projects\", href: \"/projects\" }, { label: \"devpad\" }]} />" },
		],
	},
	{
		name: "Kbd",
		description: "An inline keyboard key.",
		importStatement: 'import { Kbd } from "@f0rbit/ui";',
		props: [
			{ name: "children", type: "JSX.Element", description: "The key label" },
		],
		examples: [
			{ title: "Basic", code: "import { IconCommand, Kbd } from \"@f0rbit/ui\";\n\nPress <Kbd><IconCommand size=\"1em\" label=\"Command\" /></Kbd> <Kbd>K</Kbd> to search" },
		],
	},
	{
		name: "Avatar",
		description: "A round image with an initials fallback, and an overlapping AvatarGroup.",
		importStatement: 'import { Avatar } from "@f0rbit/ui";',
		props: [
			{ name: "name", type: "string", description: "Full name; the accessible name and the initials source" },
			{ name: "src", type: "string", description: "Image URL; initials show when absent or broken" },
			{ name: "size", type: '"sm" | "md" | "lg"', default: '"md"', description: "Size" },
			{ name: "AvatarGroup items", type: "{ name, src? }[]", description: "Avatars to stack" },
			{ name: "AvatarGroup max", type: "number", default: "3", description: "Shown before the rest collapse into +N" },
		],
		examples: [
			{ title: "Basic", code: "import { Avatar, AvatarGroup } from \"@f0rbit/ui\";\n\n<Avatar name=\"Ada Lovelace\" src={user.avatar_url} />\n<AvatarGroup items={reviewers()} max={3} label=\"Reviewers\" />" },
		],
	},
	{
		name: "Pagination",
		description: "Page navigation with ellipses, as buttons or links.",
		importStatement: 'import { Pagination } from "@f0rbit/ui";',
		props: [
			{ name: "page", type: "number", description: "Current page, 1-based" },
			{ name: "pageCount", type: "number", description: "Total pages" },
			{ name: "onPageChange", type: "(page: number) => void", description: "Renders buttons that call this" },
			{ name: "hrefFor", type: "(page: number) => string", description: "Renders links instead (takes precedence)" },
			{ name: "siblings", type: "number", default: "1", description: "Pages shown either side of the current one" },
			{ name: "label", type: "string", default: '"Pagination"', description: "Accessible name of the nav" },
		],
		examples: [
			{ title: "Basic", code: "import { Pagination } from \"@f0rbit/ui\";\n\n<Pagination page={page()} pageCount={12} onPageChange={setPage} />\n<Pagination page={2} pageCount={5} hrefFor={(n) => `?page=${n}`} />" },
		],
	},
	{
		name: "Progress",
		description: "A linear progress bar with a label and value row above a 6px track on --border; striped when indeterminate.",
		importStatement: 'import { Progress } from "@f0rbit/ui";',
		props: [
			{ name: "value", type: "number", description: "Progress, 0..max; mutually exclusive with indeterminate" },
			{ name: "max", type: "number", default: "1", description: "Upper bound" },
			{ name: "indeterminate", type: "true", description: "Striped activity state; omits aria-valuenow. Cannot be combined with value" },
			{ name: "tone", type: '"accent" | "success" | "warning" | "error" | "info" | "neutral"', description: "Fill colour; accent by default" },
			{ name: "label", type: "string", description: "Accessible name, rendered above the bar unless hideLabel is set (required)" },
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
			{ name: "optimum", type: "number", description: "Optimal value; defaults to the range midpoint (HTML meter rules)" },
			{ name: "label", type: "string", description: "Accessible name, rendered above the bar unless hideLabel is set (required)" },
			{ name: "valueText", type: "string", description: "Value column text; derived \"38 of 50\" when unset" },
			{ name: "hideLabel", type: "boolean", default: "false", description: "Hide the header row and name the bar via aria-label" },
		],
		examples: [{ title: "Regions", code: '<Meter value={84} min={0} max={100} low={50} high={80} optimum={80} label="score" />' }],
		accessibilityNotes: [
			"role=meter with aria-valuenow/valuemin/valuemax",
			"Tone follows the HTML meter algorithm: optimum region success, adjacent warning, far error",
		],
	},
	{
		name: "ProgressRing",
		description: "A small circular progress indicator.",
		importStatement: 'import { ProgressRing } from "@f0rbit/ui";',
		props: [
			{ name: "value", type: "number", description: "Progress, 0..max" },
			{ name: "max", type: "number", default: "1", description: "Upper bound" },
			{ name: "size", type: "number", default: "18", description: "Diameter in px" },
			{ name: "tone", type: '"accent" | "success" | "warning" | "error" | "info" | "neutral"', description: "Arc colour; muted by default, success when complete" },
			{ name: "label", type: "string", description: "Accessible name" },
			{ name: "children", type: "JSX.Element", description: "Centre content, legible at larger sizes" },
		],
		examples: [
			{ title: "Basic", code: "import { ProgressRing } from \"@f0rbit/ui\";\n\n<ProgressRing value={done()} max={total()} label={`${done()} of ${total()} tasks`} />" },
		],
	},
	{
		name: "MiniChart",
		description: "A small line chart with stacked bands, keyboard crosshair and an accessible data table.",
		importStatement: 'import { MiniChart } from "@f0rbit/ui";',
		props: [
			{ name: "series", type: "MiniChartSeries[]", description: "{ id, label, points: { x, y }[], tone?, band? }. A band with 2+ series draws lines only; a lone series is filled" },
			{ name: "ariaLabel", type: "string", description: "Accessible name of the chart" },
			{ name: "size", type: '"full" | "compact" | "inline"', default: '"full"', description: "full has axes and a legend; inline has neither" },
			{ name: "formatY", type: "(value: number) => string", description: "Values in readout, labels and table" },
			{ name: "formatX", type: "(ms: number) => string", description: "x labels; defaults to a UTC day" },
			{ name: "minPoints", type: "number", default: "2", description: "Below this, a not-enough-data state renders" },
			{ name: "empty", type: "JSX.Element", description: "Shown when there are no points" },
		],
		examples: [
			{ title: "Basic", code: "import { MiniChart } from \"@f0rbit/ui\";\n\n<MiniChart\n  ariaLabel=\"requests and errors\"\n  series={[\n    { id: \"requests\", label: \"requests\", points: requests },\n    { id: \"errors\", label: \"errors\", points: errors, tone: \"error\", band: \"sub\" },\n  ]}\n/>" },
		],
	},
	{
		name: "NavList",
		description: "A sidebar navigation list with collapsible groups, counts and a current item.",
		importStatement: 'import { NavList, NavGroup, NavItem } from "@f0rbit/ui";',
		props: [
			{ name: "label", type: "string", description: "Accessible name of the nav landmark (required)" },
			{ name: "value", type: "string", description: "Controlled current value; when set, NavList defers to it instead of internal state" },
			{ name: "onValueChange", type: "(value: string) => void", description: "Called with the selected item's value on user selection only" },
			{ name: "NavGroup title", type: "string", description: "Group heading text" },
			{ name: "NavGroup collapsible", type: "boolean", default: "false", description: "Renders the title as a toggle button; default is a static label" },
			{ name: "NavGroup defaultOpen", type: "boolean", default: "true", description: "Initial open state for collapsible groups" },
			{ name: "NavItem value", type: "string", description: "The selection value this row represents" },
			{ name: "NavItem href", type: "string", description: "Renders an <a href> instead of a button; the link still navigates on click" },
			{ name: "NavItem leading", type: "JSX.Element", description: "Leading mark (an icon), rendered in .nav-item-leading" },
			{ name: "NavItem count", type: "number | string", description: "Right-aligned count, rendered as a plain Badge" },
			{ name: "NavItem trailing", type: "JSX.Element", description: "Additional trailing content, rendered before the count" },
		],
		examples: [
			{ title: "Basic", code: "import { NavList, NavGroup, NavItem } from \"@f0rbit/ui\";\n\n<NavList label=\"Sections\" value=\"inbox\" onValueChange={setCurrent}>\n  <NavItem value=\"inbox\" leading={<InboxIcon />} count={12}>Inbox</NavItem>\n  <NavGroup title=\"Projects\" collapsible>\n    <NavItem value=\"atlas\" count={4}>Atlas</NavItem>\n  </NavGroup>\n  <NavGroup title=\"Feeds\">\n    <NavItem value=\"hacker-news\" href=\"#hacker-news\" leading={<RssIcon />}>Hacker News</NavItem>\n  </NavGroup>\n</NavList>" },
		],
		accessibilityNotes: [
			"Renders a <nav> landmark named by label; label is required because an unnamed second nav is an a11y bug",
			"One roving tab stop across items and group headers: arrow keys move it, Home/End jump to the ends",
			"ArrowLeft/ArrowRight on a collapsible group header collapses/expands it",
			"The current item gets aria-current=\"page\" (href items) or aria-current=\"true\"",
			"Collapsed groups keep their items rendered under hidden, so counts and find-in-page still work",
		],
		compositionPatterns: [
			"Sidebar with counts: the count prop renders a Badge size=\"sm\" shape=\"plain\" — the one count look",
			"Section with a static label: <NavGroup title=\"Feeds\"> (no collapsible) renders a plain eyebrow",
			"Link nav: href NavItems navigate normally; pair value with the route and control via value/onValueChange",
		],
		commonMistakes: [
			"Forgetting label — the nav landmark is unnamed",
			"NavItem outside NavList has no selection context; always render items inside a NavList",
			"Reusing one NavItem value for two rows — selection matches the first",
		],
	},
	{
		name: "CommandPalette",
		description: "A Cmd+K-style command palette over a Modal: a combobox ranks a list of commands.",
		importStatement: 'import { CommandPalette } from "@f0rbit/ui";',
		props: [
			{ name: "open", type: "boolean", description: "Controls visibility; the query resets every time it opens" },
			{ name: "onClose", type: "() => void", description: "Escape and backdrop click call this" },
			{ name: "commands", type: "readonly CommandPaletteCommand[]", description: "{ id, label, group?, description?, shortcut?, keywords?, disabled? }; description is a second line under the label, shortcut is JSX (a Kbd), keywords and description feed the default rank" },
			{ name: "onRun", type: "(command: CommandPaletteCommand) => void", description: "Enter or a click on a command; the palette closes afterwards" },
			{ name: "rank", type: "(query: string, command: CommandPaletteCommand) => number | null", description: "Score per command: lower sorts first, null hides. The default is a case-insensitive substring score over label + keywords, or description on its own (0 for every match, so order follows input)" },
			{ name: "order", type: 'CommandPaletteOrder — "group" | "ranked"', default: '"group"', description: "group keeps one section per group, ordered by its best score (ties by first appearance, ungrouped first); ranked is one flat score-ordered list with a header re-emitted per run of the same group" },
			{ name: "placeholder", type: "string", default: '"Type a command…"', description: "Input placeholder" },
			{ name: "emptyState", type: "JSX.Element", default: '"No matches"', description: "Shown when nothing matches" },
			{ name: "label", type: "string", default: '"Command palette"', description: "Accessible name of the dialog and listbox" },
			{ name: "queryAction", type: "CommandPaletteQueryAction — { command: (query) => row | null, onRun: (query) => void }", description: "One last row built from the typed text, never passed to rank. command must be pure and its id must not match a command's. Choosing the row closes the palette, then calls queryAction.onRun instead of onRun" },
		],
		examples: [
			{ title: "Basic", code: "import { createSignal } from \"solid-js\";\nimport { CommandPalette, Kbd } from \"@f0rbit/ui\";\n\nconst [open, setOpen] = createSignal(false);\n\n<CommandPalette\n  open={open()}\n  onClose={() => setOpen(false)}\n  commands={[\n    { id: \"search\", label: \"Search items…\", shortcut: <Kbd>/</Kbd> },\n    { id: \"refresh\", label: \"Refresh all sources\", group: \"Feed\", shortcut: <Kbd>R</Kbd> },\n  ]}\n  onRun={(command) => run(command)}\n/>" },
		],
		accessibilityNotes: [
			"The input is role=\"combobox\" with aria-activedescendant pointing at the highlighted option in the listbox",
			"ArrowUp/ArrowDown move the highlight, wrapping and skipping disabled commands; Enter runs it",
			"The Cmd+K/Ctrl+K wiring belongs to the app, not the component",
			"Escape, the focus trap and focus restore belong to the underlying Modal",
		],
		compositionPatterns: [
			"Grouped commands: set group; ungrouped commands list first, then groups in first-appearance order",
			"Shortcut hints: shortcut={<Kbd><IconCommand size=\"1em\" label=\"Command\" />K</Kbd>} renders right-aligned in .command-palette-hint",
		],
		commonMistakes: [
			"Forgetting onClose — Escape and backdrop click can't close the palette",
			"Changing commands without stable ids — the highlight points at ids",
			"Relying on the palette to wire Cmd+K itself — listen for the key in your app",
		],
	},
	{
		name: "Combobox",
		description: "An input with a filtered list of options — pick a value (select mode) or type free text with suggestions (free mode), synchronous or loaded from a server (loadOptions). The mode decides the value's type (T | null vs string vs the whole option), so the compiler rejects the wrong handler.",
		importStatement: 'import { Combobox, type ComboboxOption } from "@f0rbit/ui";',
		props: [
			{ name: "mode", type: '"select" | "free"', default: '"select"', description: "Decides the value's type: T | null in select mode, the typed string in free mode. A loadOptions present instead selects the async variant of the mode" },
			{ name: "options", type: "ComboboxOption<T>[]", description: "{ value, label, description?, keywords?, disabled? }. Sync modes only — passing options with loadOptions is a type error" },
			{ name: "label", type: "string", description: "Accessible name of the input and its listbox, shown as a visible caption unless hideLabel is set" },
			{ name: "hideLabel", type: "boolean", default: "false", description: "Hide the visible caption; label stays the accessible name (aria-label), for dense rows and tables" },
			{ name: "loadOptions", type: "ComboboxLoader<T>", description: "Async modes only: (query, signal) => Promise<ComboboxOption<T>[]> — server-side search. Runs once with \"\" on open, then on the debounced query; superseded requests are aborted; the server's order is kept" },
			{ name: "debounceMs", type: "number", default: "200", description: "Async modes: delay between a keystroke and the load it triggers" },
			{ name: "schedule", type: "ScheduleFn", default: "setTimeout", description: "Async modes: injectable debounce scheduler. Primarily for tests — pass a manual queue (run, ms) => () => cancel so debounced loads are driven deterministically" },
			{ name: "loadingState", type: "JSX.Element", default: '"Searching…"', description: "Async modes: shown while the first load is in flight" },
			{ name: "errorState", type: "(error: unknown, retry: () => void) => JSX.Element", default: '"Couldn\'t load results" + Retry', description: "Async modes: shown when the load rejects; retry re-calls the loader" },
			{ name: "value", type: "T | null (select) | string (free) | ComboboxOption<T> | null (async select)", description: "Controlled value. Async select carries the whole option — its label may not be in the current results" },
			{ name: "onChange", type: "(value: T | null) => void | (value: string) => void | (option: ComboboxOption<T> | null) => void", description: "Select: the picked value. Async select: the picked option. Free: every keystroke and accepted suggestions" },
			{ name: "onCommit", type: "(value: string) => void", description: "Free mode only: Enter with no suggestion highlighted; fires with the panel closed too" },
			{ name: "clearable", type: "boolean", default: "false", description: "Select mode: renders a clear button that calls onChange(null)" },
			{ name: "rank", type: "(query, option) => number | null", description: "Lower is better, null hides; default is substring over label + keywords (same contract as CommandPalette)" },
			{ name: "placeholder", type: "string", description: "Input placeholder" },
			{ name: "emptyState", type: "JSX.Element", default: '"No matches"', description: "Select mode only: shown when nothing matches; free mode closes the list instead" },
			{ name: "disabled", type: "boolean", default: "false", description: "Disable the input" },
			{ name: "error", type: "boolean", default: "false", description: "Error styling on the input" },
		],
		examples: [
			{ title: "Select mode", code: '<Combobox label="repo" options={repos} value={repo()} onChange={setRepo} clearable />' },
			{ title: "Free-text mode", code: '<Combobox mode="free" label="search runs" options={recent} value={query()} onChange={setQuery} onCommit={setCommitted} />' },
			{ title: "Async select", code: '<Combobox\n  label="assignee"\n  loadOptions={(query, signal) => searchUsers(query, signal)}\n  value={assignee()}\n  onChange={setAssignee}\n  clearable\n/>' },
		],
		accessibilityNotes: [
			"role=combobox input with aria-autocomplete=list, aria-expanded, aria-controls and aria-activedescendant only while an option is highlighted",
			"Select mode auto-highlights the first enabled match; free mode highlights nothing until an arrow key, so Enter keeps what was typed",
			"Arrows wrap over enabled matches and skip disabled options",
			"The open panel renders in the top layer and escapes clipping; Escape inside a Modal closes only the listbox (a second Escape closes the Modal)",
			"Async modes announce the result count politely and set aria-busy on the listbox while a load is in flight",
		],
		commonMistakes: [
			"Passing onCommit to a select combobox or clearable to a free one — the mode keys are never-typed and the compiler rejects them",
			"Passing options or rank together with loadOptions — the loader replaces the list and the server's order is kept; both are type errors",
			"Treating the async select value as T — value and onChange carry the whole ComboboxOption",
			"Expecting blur to select the typed text in free mode — free mode keeps the text exactly as typed",
			"Treating the typed text as the value in select mode — it is a query only; blur and Escape revert it to the selected label",
		],
	},
	{
		name: "ContextMenu",
		description: "A menu opened where the pointer is: right-click (or Shift+F10 / the ContextMenu key) over a target region opens a DropdownMenu at a virtual anchor at the pointer.",
		importStatement: 'import { ContextMenu, DropdownMenu, DropdownItem } from "@f0rbit/ui";',
		props: [
			{ name: "menu", type: "JSX.Element", description: "The menu element, e.g. menu={<DropdownMenu align=\"start\"><DropdownItem … /></DropdownMenu>}" },
			{ name: "children", type: "JSX.Element", description: "The target region: right-click it, or press Shift+F10 / the ContextMenu key on it, to open" },
			{ name: "disabled", type: "boolean", default: "false", description: "Leave the target's native context menu alone" },
		],
		examples: [
			{ title: "Basic", code: '<ContextMenu\n  menu={\n    <DropdownMenu align="start">\n      <DropdownItem>Cut</DropdownItem>\n      <DropdownItem>Paste</DropdownItem>\n    </DropdownMenu>\n  }\n>\n  <div class="pane">Right-click me</div>\n</ContextMenu>' },
		],
		accessibilityNotes: [
			"Right-click, Shift+F10 or the ContextMenu key opens the menu; the same menu/menuitem structure as Dropdown",
			"Focus starts on the first enabled item and returns to the element the menu was opened from",
			"Escape inside a Modal closes only the menu; a second Escape closes the Modal",
			"Right-clicking inside the open menu keeps it where it is and suppresses the native one",
		],
		compositionPatterns: [
			"Menu content: the menu prop is a plain <DropdownMenu align=\"start\"> — DropdownItem, DropdownDivider and DropdownItem shortcut all work unchanged",
		],
		commonMistakes: [
			"Building the menu content with raw <ul>/<li> — pass a DropdownMenu so focus, roving and Escape handling come for free",
			"Expecting the menu to be a child of the region in the DOM — it renders in the top layer only while open",
		],
	},
	{
		name: "JsonTree",
		description: "A collapsible JSON viewer on Tree semantics: RFC 6901 pointer ids, devtools-style inline previews, copy value/path actions and chunked arrays.",
		importStatement: 'import { JsonTree } from "@f0rbit/ui";',
		props: [
			{ name: "value", type: "JsonValue", description: "The JSON document to render (string | number | boolean | null | arrays | objects)" },
			{ name: "label", type: "string", description: "Accessible name of the tree root" },
			{ name: "defaultExpandDepth", type: "number", default: "1", description: "How many levels below the root start expanded (1 = only the root, so its children are visible and collapsed)" },
			{ name: "expanded", type: "string[]", description: "Controlled expansion; ids are RFC 6901 pointers (\"/stages/0/name\")" },
			{ name: "onExpandedChange", type: "(ids: string[]) => void", description: "Called with the next expanded ids on user toggles" },
			{ name: "chunkSize", type: "number", default: "100", description: "Arrays/objects longer than this group into \"[0 … 99]\" range rows" },
			{ name: "copy", type: "boolean", default: "true", description: "Per-row \"copy value\" / \"copy path\" actions" },
			{ name: "clipboard", type: "ClipboardWriter", description: "Clipboard writer; defaults to navigator.clipboard.writeText, resolved on click" },
			{ name: "rootName", type: "string", default: '"root"', description: "The root row's key text and name prefix" },
			{ name: "wrap", type: "boolean", default: "false", description: "Wrap long keys and primitive values instead of cutting them off" },
			{ name: "…div attrs", type: "JSX.HTMLAttributes<HTMLDivElement>", description: "class and other div attributes pass through" },
		],
		examples: [
			{
				title: "Basic",
				code: '<JsonTree\n  value={{ id: "r_9f2c", stages: [{ name: "staging", traffic: 0 }] }}\n  label="run"\n/>',
			},
			{ title: "Expanded two levels", code: '<JsonTree value={payload} label="payload" defaultExpandDepth={2} />' },
		],
		accessibilityNotes: [
			"Built on the Tree component: role=tree/treeitem, arrow-key roving focus and aria-expanded come for free",
			"Each row's accessible name is a concise \"key: value\" or \"key, array, N items\" label, not the raw preview",
			"Copy actions are buttons with tabindex=-1 and labelled Copy value / Copy path",
		],
		compositionPatterns: [
			'Run/pipeline payload inspectors: <JsonTree value={run} label="run" defaultExpandDepth={2} />',
			"Controlled expansion shared with a breadcrumb: expanded={ids} onExpandedChange={setIds}",
		],
		commonMistakes: [
			"Expecting deep content visible at defaultExpandDepth={1} — the default expands the root only, so its children show collapsed",
			"Parsing the visible preview text — it is truncated for display; copy value gives the real JSON",
		],
	},
	{
		name: "LogViewer",
		description: "A windowed log tail on --code-bg: fixed-height virtual rows, follow-to-bottom with an \"N new lines\" pill, tone-coloured level words and <mark> highlighting.",
		importStatement: 'import { LogViewer } from "@f0rbit/ui";',
		props: [
			{ name: "lines", type: "readonly LogLine[]", description: "{ id, text, level?, time?, source? } — time is preformatted by the consumer so server and client agree; source is data only, never rendered" },
			{ name: "label", type: "string", description: "Accessible name of the scroll viewport (role=region)" },
			{ name: "height", type: "number", description: "Viewport height in px" },
			{ name: "rowHeight", type: "number", default: "20", description: "Fixed line height in px, mirrored into --log-row-height" },
			{ name: "follow", type: "boolean", description: "Controlled follow; passing it makes scroll/pill follow changes report-only" },
			{ name: "defaultFollow", type: "boolean", default: "true", description: "Start pinned to the bottom (uncontrolled)" },
			{ name: "onFollowChange", type: "(following: boolean) => void", description: "Called when a scroll releases or re-engages following" },
			{ name: "highlight", type: "string", description: "Case-insensitive substring wrapped in <mark>" },
			{ name: "lineNumbers", type: "boolean", default: "true", description: "Line-number gutter" },
			{ name: "announce", type: "boolean", default: "false", description: "role=log polite live region on the line list (a firehose would spam screen readers — opt in deliberately)" },
			{ name: "empty", type: "JSX.Element", description: "Replaces the default \"No lines\" message when lines is empty" },
			{ name: "selected", type: "string | null", description: "Id of the selected line. Passing this or onSelectedChange (read at mount) makes lines selectable" },
			{ name: "onSelectedChange", type: "(id: string | null) => void", description: "Called on click, Enter or Space; choosing the selected line passes null" },
			{ name: "…div attrs", type: "JSX.HTMLAttributes<HTMLDivElement>", description: "class and other div attributes pass through" },
		],
		examples: [
			{
				title: "Basic",
				code: '<LogViewer\n  lines={lines}\n  label="run log"\n  height={320}\n  highlight="error"\n/>',
			},
			{ title: "Empty state", code: '<LogViewer lines={[]} label="run log" height={200} empty={<p>Nothing yet</p>} />' },
		],
		accessibilityNotes: [
			"The viewport is role=region with tabindex=0, labelled by the label prop",
			"Every rendered line carries aria-posinset/aria-setsize for its real position in the full list",
			"The level is rendered as the word in tone text (WCAG 1.4.1), never colour alone",
			"announce={false} by default: a fast log would spam the live region; opt in when lines arrive slowly",
		],
		compositionPatterns: [
			"Deploy tail: <LogViewer lines={run.lines} label=\"run log\" height={400} follow={following()} onFollowChange={setFollowing} />",
			"Search the tail: highlight={query} wraps every match in <mark>",
		],
		commonMistakes: [
			"Passing Date-formatted time strings on the server that differ on the client — preformat time yourself so server and client agree",
			"Wrapping long lines — rows are fixed-height and never wrap; wide lines scroll horizontally",
			"Reading line.content for the level colour — pass level and let the component render the word",
		],
	},
	{
		name: "Waterfall",
		description: "A span/timing treegrid: nested rows with Tree guides, accent-tinted CSS bars placed by --waterfall-start/size, the duration after each bar, marks, extra columns and an optional windowed mode.",
		importStatement: 'import { Waterfall } from "@f0rbit/ui";',
		props: [
			{ name: "spans", type: "readonly WaterfallSpan[]", description: "{ id, label, start, duration, tone?, children?, data? } — start and duration share one unit (ms), absolute or trace-relative" },
			{ name: "label", type: "string", description: "Accessible name of the treegrid" },
			{ name: "range", type: "[number, number]", description: "Zoom/pan window in the spans' unit. Default: min start to max end over every span. Spans outside it draw no bar" },
			{ name: "marks", type: "{ time: number; label: string }[]", description: "Vertical reference lines through every lane, labelled in the header only" },
			{ name: "columns", type: "{ key: string; header: string; render: (span) => JSX.Element }[]", description: "Extra gridcells between the span name and the bar lane" },
			{ name: "defaultExpanded", type: "boolean | string[]", default: "true", description: "Initial expansion (read once): true = every parent open, false = none, or the ids to open" },
			{ name: "expanded", type: "string[]", description: "Controlled expanded ids" },
			{ name: "onExpandedChange", type: "(expanded: string[]) => void", description: "Called with the next expanded ids" },
			{ name: "selected", type: "string | null", description: "Controlled selected span id" },
			{ name: "onSelectedChange", type: "(id: string | null) => void", description: "Called on row click, Enter or Space; selecting the selected row clears it" },
			{ name: "selectionFollowsFocus", type: "boolean", default: "false", description: "Keys that move focus to another row also select it" },
			{ name: "labelHeader", type: "string", default: '"span"', description: "Header of the span-name column" },
			{ name: "formatTime", type: "(ms: number) => string", description: "Formats the duration label and the bar cell's accessible name (default formatDuration: 182 ms, 1.24 s)" },
			{ name: "virtual", type: "{ height: number; rowHeight: number }", description: "Fixed-height windowed scrolling; rows are exactly rowHeight px and never wrap" },
			{ name: "…div attrs", type: "JSX.HTMLAttributes<HTMLDivElement>", description: "class and other div attributes pass through" },
		],
		examples: [
			{
				title: "Basic",
				code: '<Waterfall\n  label="run trace"\n  spans={[\n    { id: "root", label: "POST /runs", start: 0, duration: 920, children: [\n      { id: "vault", label: "vault.messages", start: 400, duration: 470, tone: "error" },\n    ] },\n  ]}\n/>',
			},
			{ title: "Zoomed with a mark", code: '<Waterfall spans={spans} label="run trace" range={[380, 900]} marks={[{ time: 500, label: "p95" }]} />' },
		],
		accessibilityNotes: [
			"APG treegrid: flat role=row rows carry aria-level/aria-posinset/aria-setsize/aria-expanded/aria-selected, with no nested groups",
			"Each row has a rowheader (the span name) and a bar gridcell named \"starts at 120 ms, lasts 340 ms\"",
			"Rows first: Up/Down/Home/End/PageUp/PageDown move rows, Right expands then enters the cells, Left walks back out then collapses, Escape returns to the row, typing jumps to the next row starting with the letter",
			"Selection is on the row (aria-selected); tone is also carried by the duration text colour and the accessible name, never colour alone",
		],
		compositionPatterns: [
			"Trace detail pane: selected={id()} onSelectedChange={setId} and render the chosen span's data beside it",
			"Zoom control: keep range in a signal and hand it to Waterfall; the axis ticks and every bar re-derive",
		],
		commonMistakes: [
			"Mixing units — start, duration, range and marks must all be in the same unit as formatTime expects",
			"Expecting bars for spans outside range — they draw no bar and the cell reads \"outside the visible range\"",
			"Reading defaultExpanded after mount — it seeds once; control expansion with expanded",
		],
	},
	{
		name: "DiffView",
		description: "A git-style diff on --code-bg: a unified patch or a before/after pair rendered through the Myers line diff, with a sr-only kind prefix on every changed line and unchanged runs collapsed behind a Show-N button.",
		importStatement: 'import { DiffView, parseUnifiedDiff, diffLines, collapseContext } from "@f0rbit/ui";',
		props: [
			{ name: "patch", type: "string", description: "A unified diff to parse (exclusive with before/after)" },
			{ name: "before", type: "string", description: "The old text; DiffView runs its Myers line diff against after (exclusive with patch)" },
			{ name: "after", type: "string", description: "The new text (exclusive with patch)" },
			{ name: "label", type: "string", description: "Accessible name of the diff (the sr-only table caption)" },
			{ name: "fileName", type: "string", description: "File name shown in the header, next to the +/− counts" },
			{ name: "mode", type: '"unified" | "split"', default: '"unified"', description: "unified shows one line per row; split pairs each removed line with the added line that replaces it and scrolls horizontally on narrow containers" },
			{ name: "context", type: "number", default: "3", description: "Unchanged lines kept around each change; longer runs collapse behind a Show-N button" },
			{ name: "copy", type: "boolean", default: "true", description: "Header copy button; copies the patch text (or the diff as a git-style body)" },
			{ name: "clipboard", type: "ClipboardWriter", description: "Clipboard writer; defaults to navigator.clipboard.writeText, resolved on click" },
			{ name: "copiedDuration", type: "number", default: "1500", description: "How long the copy button reads \"copied\", in ms" },
			{ name: "lineNumbers", type: "boolean", default: "true", description: "Show the line-number columns" },
			{ name: "…div attrs", type: "JSX.HTMLAttributes<HTMLDivElement>", description: "class and other div attributes pass through" },
		],
		examples: [
			{
				title: "From a patch",
				code: '<DiffView\n  patch={patch}\n  label="pipeline.ts diff"\n  fileName="pipeline.ts"\n/>',
			},
			{
				title: "From before/after",
				code: '<DiffView before={oldConfig} after={newConfig} label="config diff" mode="split" />',
			},
		],
		accessibilityNotes: [
			"Every changed line starts with an sr-only \"added: \"/\"removed: \" prefix — colour and the +/− glyph are never the only signal",
			"The header counts are aria-hidden and mirrored in an sr-only summary; the table is named by the sr-only caption",
			"Fold rows are full-row buttons with aria-expanded; the button stays mounted across the toggle so focus is preserved",
		],
		compositionPatterns: [
			'Run detail side panel: <DiffView patch={run.patch} label="config diff" fileName="pipeline.ts" />',
			"Preview an edit: <DiffView before={draft} after={edited} label=\"edit preview\" />",
			"The .diff-surface / .diff-line-added/removed/fold classes are shared — ImpactPreview-style recipes render them on their own elements",
		],
		commonMistakes: [
			"Passing both patch and before/after — they are exclusive; pick one input per DiffView",
			"Expecting word-level highlighting — the diff is line-level (Myers), never intra-line",
			"Reusing the row tone colours in your own CSS — the tones live in diff-view.css and carry over to consumers",
		],
	},
	{
		name: "CalendarHeatmap",
		description: "A GitHub-style activity grid on an --accent ramp: week columns aligned to an explicit week start, floor-method quantile level thresholds, APG roving-focus arrow keys and one readout line under the grid instead of 365 tooltips.",
		importStatement: 'import { CalendarHeatmap } from "@f0rbit/ui";',
		props: [
			{ name: "values", type: "Readonly<Record<IsoDate, number>>", description: "Counts per ISO date; a missing date counts 0 (the empty level)" },
			{ name: "start", type: "IsoDate", description: "First day of the range (inclusive); columns extend to the enclosing week's start" },
			{ name: "end", type: "IsoDate", description: "Last day of the range (inclusive); columns extend to the enclosing week's end" },
			{ name: "label", type: "string", description: "Accessible name of the grid AND the unit of the default value text (\"12 runs\")" },
			{ name: "thresholds", type: "readonly number[]", description: "Ascending level thresholds; default: floor-method quantiles of the non-zero values, 4 levels" },
			{ name: "weekStartsOn", type: "0 | 1", default: "1", description: "First day of the week: 0 = Sunday, 1 = Monday" },
			{ name: "locale", type: "string", default: '"en-US"', description: "BCP 47 tag for weekday/month/date names (always formatted in UTC, so server and client agree)" },
			{ name: "formatValue", type: "(value: number, date: IsoDate) => string", description: "The value text in the readout and each cell's aria-label; default \"N runs\" / \"No runs\"" },
			{ name: "onSelect", type: "(date: IsoDate) => void", description: "Called with the ISO date when a cell is activated" },
			{ name: "…div attrs", type: "JSX.HTMLAttributes<HTMLDivElement>", description: "class and other div attributes pass through" },
		],
		examples: [
			{
				title: "Basic",
				code: '<CalendarHeatmap\n  label="runs"\n  start="2026-08-01"\n  end="2026-12-17"\n  values={runsByDate}\n/>',
			},
			{ title: "Explicit thresholds", code: '<CalendarHeatmap label="runs" start={start} end={end} values={values} thresholds={[1, 4, 8]} />' },
		],
		accessibilityNotes: [
			"APG data grid: one row per weekday, a focusable <button> cell per day, roving focus (tabindex 0 on the focused cell, which starts on end)",
			"Every cell's aria-label is the full sentence \"12 runs on Thursday, March 12, 2026\" — no colour-only levels and no 365 tooltips; one readout line mirrors the focused or hovered day",
			"Keyboard: arrows move a day/week, Home/End the focused week's bounds, PageUp/PageDown four weeks; movement clamps to the range so voids are never focused",
			"The top ramp level (--accent) is contrast-tested at 3:1 against --bg in both themes",
		],
		compositionPatterns: [
			"Pipeline activity per day: feed values from your own date-keyed counts; the component never reads the clock",
			"Custom wording: formatValue={(v) => (v === 0 ? \"quiet\" : `${v} builds`)} changes the readout and every cell label",
		],
		commonMistakes: [
			"Reading the level out of the DOM — pass thresholds explicitly if you need the exact split elsewhere; the default quantiles depend on the data",
			"Wide ranges page-overflow — the strip scrolls horizontally INSIDE the component; never wrap it in a second scroller",
			"Changing weekStartsOn or locale between server and client — the grid is UTC arithmetic, so both sides must use the same values to hydrate unchanged",
		],
	},
	{
		name: "OverlapFinder",
		description: "Aligned strips for finding a meeting time across time zones: one shared UTC-offset axis, a lane per person, a green band over the required lanes' shared free time and an accent-outlined proposal inside it. The slot is display-only; your own controls change it.",
		importStatement: 'import { OverlapFinder } from "@f0rbit/ui";',
		props: [
			{ name: "label", type: "string", description: "Title and accessible name of the group" },
			{ name: "description", type: "string", description: "Sub line under the title (\"45 min · Tue 12 Jan 2027 · 3 required, 1 optional\")" },
			{ name: "lanes", type: "readonly OverlapLane[]", description: "{ id, name, avatarSrc?, place?, offsetMinutes, available, busy?, optional? } — available/busy are instants in ms; offsetMinutes is a resolved UTC offset (zoneOffsetMinutes)" },
			{ name: "range", type: "TimeRange", description: "The visible window as [start, end] ms; every interval is clipped to it, never wrapped" },
			{ name: "duration", type: "number", description: "Meeting length in ms; sizes the default proposal" },
			{ name: "proposal", type: "TimeRange | null", description: "The proposed slot (controlled). null draws none; undefined falls back to defaultProposal" },
			{ name: "defaultProposal", type: "TimeRange | null", default: "first shared window that fits duration", description: "Used while proposal is undefined. Nothing inside the component edits the proposal" },
			{ name: "tickStep", type: "ClockStepMinutes", default: "180", description: "Minutes between axis ticks: 60, 120, 180, 240 or 360" },
			{ name: "axisOffsetMinutes", type: "number", default: "0", description: "UTC offset of the axis clock in minutes" },
			{ name: "axisLabel", type: "string", default: '"UTC"', description: "Name of the axis clock, used in the caption, the pill sentences and the screen-reader text" },
			{ name: "locale", type: "string", default: '"en-US"', description: "BCP 47 tag for the weekday names of day shifts (always formatted in UTC, so server and client agree)" },
			{ name: "text", type: "Partial<OverlapFinderText>", description: "Legend, optional eyebrow, badge (\"{d} shared\"), axis caption and screen-reader templates" },
			{ name: "actions", type: "JSX.Element", description: "Footer, right side (\"Other slots\", \"Propose 14:30 UTC\")" },
			{ name: "…div attrs", type: "JSX.HTMLAttributes<HTMLDivElement>", description: "class and other div attributes pass through" },
		],
		examples: [
			{
				title: "Basic",
				code: '<OverlapFinder\n  label="Billing API access review"\n  range={[start, end]}\n  duration={45 * 60_000}\n  lanes={lanes}\n/>',
			},
			{
				title: "Controlled proposal with actions",
				code: '<OverlapFinder\n  label="Billing API access review"\n  range={range}\n  duration={duration}\n  lanes={lanes}\n  proposal={slot()}\n  actions={<Button variant="ghost" size="sm" onClick={nextSlot}>Other slots</Button>}\n/>',
			},
		],
		accessibilityNotes: [
			"role=\"group\" named by the title; the lanes are a list and each item carries hidden text with the lane's working hours, busy time and whether it is free at the proposed time",
			"One hidden summary reads the shared windows and the proposal; the bars, band, proposal box, axis and legend are aria-hidden",
			"Colour and hatching are never the only signal: the badge, the pill and the hidden text carry the same facts",
			"The proposal pill (--accent-fg on --accent) is contrast-tested at 4.5:1 in both themes",
		],
		compositionPatterns: [
			"Resolve zone offsets once on the server: offsetMinutes: zoneOffsetMinutes(at, \"Europe/London\"), then pass numbers down so hydration agrees",
			"Candidate slots: keep the chosen slot in a signal and hand it to proposal; an \"Other slots\" button in the actions slot just writes the signal",
		],
		commonMistakes: [
			"Passing a zone name instead of a resolved offsetMinutes, or resolving it only on the client, so server and client disagree on local times",
			"One offset per lane across the whole window: around a DST change inside range, local labels are approximate. Keep the window short or resolve the offset at the proposal's instant",
			"Passing duration or intervals in minutes: every time value is milliseconds",
			"Expecting an optional lane to narrow the band — it never does",
		],
	},
	// [anchor: impact-preview]
	{
		name: "ImpactPreview",
		description: "A git-style access diff for a change that adds and removes people: everyone losing access is listed, the first few gains are shown, and the rest plus the unchanged group fold behind disclosure rows.",
		importStatement: 'import { ImpactPreview } from "@f0rbit/ui";',
		props: [
			{ name: "label", type: "string", description: "Header left and the accessible name of the region, e.g. \"access · billing-api\"" },
			{ name: "removed", type: "readonly ImpactMember[]", description: "People losing access; always shown, listed first" },
			{ name: "added", type: "readonly ImpactMember[]", description: "People gaining access; the first addedVisible are shown and the rest fold" },
			{ name: "unchanged", type: "readonly ImpactMember[]", description: "People who keep access; folded into one row" },
			{ name: "addedVisible", type: "number", default: "4", description: "How many added people are listed before the fold" },
			{ name: "unchangedSummary", type: "string", description: "The unchanged fold's text, e.g. \"Platform team\"; default: the first 3 names and an ellipsis" },
			{ name: "text", type: "Partial<ImpactPreviewText>", description: "Wording: the line prefixes (removed, added, unchanged), the sr-only summary, the two fold templates and expand/collapse" },
			{ name: "…section attrs", type: "JSX.HTMLAttributes<HTMLElement>", description: "class and other section attributes pass through" },
		],
		examples: [
			{
				title: "Basic",
				code: '<ImpactPreview\n  label="access · billing-api"\n  removed={losing}\n  added={gaining}\n  unchanged={keeping}\n  unchangedSummary="Platform team"\n/>',
			},
			{
				title: "Show more people before the fold",
				code: '<ImpactPreview label="access · docs" removed={[]} added={gaining} unchanged={[]} addedVisible={8} />',
			},
		],
		accessibilityNotes: [
			"Every person's line starts with an sr-only \"loses access: \" / \"gains access: \" / \"unchanged: \" prefix — colour and the gutter glyph are never the only signal",
			"The visible header counts are aria-hidden and mirrored by an sr-only summary such as \"1 loses access, 9 gain access, 6 unchanged\"",
			"Each fold is a full-row button with aria-expanded and aria-controls; the button stays mounted when it opens, so focus is kept",
		],
		compositionPatterns: [
			"Wrap it with your own from and to Badges and Cancel / Apply Buttons — those are the page's composition, not the component's",
			"Confirm a sensitive change: render it inside an AlertDialog so the person sees who gains and loses access before confirming",
			"The .diff-surface / .diff-line-* classes it uses are DiffView's — never re-declare the tones",
		],
		commonMistakes: [
			"Expecting the from and to pills and the Apply button to come with it — they are not part of the component",
			"Re-declaring the tone colours in your own CSS — they live in diff-view.css and carry over",
			"Reusing an id within a group — the member id is the row's identity",
		],
	},
	{
		name: "SettingTrace",
		description: "A layer table that answers \"why is this value 3?\": each layer either sets a value or inherits it, the last set layer is the source, and the effective value is derived, so no status can contradict the values.",
		importStatement: 'import { SettingTrace } from "@f0rbit/ui";',
		props: [
			{ name: "label", type: "string", description: "Title and the table's accessible name (the caption)" },
			{ name: "settingKey", type: "string", description: "Mono sub line under the title, e.g. \"deploy.approvals.required\"" },
			{ name: "layers", type: "readonly [SettingLayerSet<T>, ...SettingLayer<T>[]]", description: "Most general layer first. Each is { kind: \"set\", scope, name, value, setBy? } or { kind: \"inherit\", scope, name, setBy? }. The base layer must be set (checked at compile time)" },
			{ name: "format", type: "(value: T) => string", description: "Value text; default String(value)" },
			{ name: "text", type: "Partial<SettingTraceText>", description: "Column headers, status words, \"Effective\" and the footer template \"from {scope} · {name}\"" },
			{ name: "…div attrs", type: "JSX.HTMLAttributes<HTMLDivElement>", description: "class and other div attributes pass through (children are ignored)" },
		],
		examples: [
			{
				title: "Basic",
				code: '<SettingTrace\n  label="Required approvals"\n  settingKey="deploy.approvals.required"\n  layers={[\n    { kind: "set", scope: "default", name: "Built-in", value: 1 },\n    { kind: "set", scope: "team", name: "Platform", value: 3, setBy: "priya" },\n    { kind: "inherit", scope: "project", name: "billing-api" },\n  ]}\n/>',
			},
			{ title: "Custom value text", code: '<SettingTrace label="Timeout" layers={layers} format={(seconds) => `${seconds}s`} />' },
		],
		accessibilityNotes: [
			"A native <table>: the caption is the label, every row header is the scope plus the name, and the Effective total is a <tfoot> row",
			"A strikethrough is not announced, so the Status column's words (source, inherits, overridden) carry the meaning",
			"Not interactive: there is no sorting and no focusable control",
			"In a container narrower than 470px the Set by column and the footer's \"from\" cell are hidden; Status stays",
		],
		compositionPatterns: [
			"Beside a settings field: render the field's own control next to a SettingTrace for the same key",
			"Wording: text={{ effective: \"Total\", from: \"set by {name}\" }} rewrites the footer without touching the derivation",
		],
		commonMistakes: [
			"Passing an API array whose first entry may be an inherit layer — narrow it once (layers[0]?.kind === \"set\") before rendering",
			"Computing statuses yourself — they derive from the layers; reorder the layers instead",
			"Expecting an Override button or a badge in the header — the layer table draws neither; compose them beside it",
		],
	},
	// OtpInput (1.3.0)
	{
		name: "OtpInput",
		description: "A one-time-code field: joined slot groups drawn over one real input, so paste, SMS autofill and screen readers behave like a normal field.",
		importStatement: 'import { OtpInput } from "@f0rbit/ui";',
		props: [
			{ name: "label", type: "string", description: "Accessible name of the input, shown as a visible caption unless hideLabel is set" },
			{ name: "hideLabel", type: "boolean", default: "false", description: "Hide the visible caption; label stays the accessible name (aria-label)" },
			{ name: "groups", type: "readonly number[]", default: "[3, 3]", description: "Slot count per group; the code length is their sum, so there is no separate length prop. [4] is one group of four with no separator" },
			{ name: "value", type: "string", description: "Controlled code; sanitised and clipped to the length for display. Omit to use defaultValue" },
			{ name: "defaultValue", type: "string", description: "Initial code of the uncontrolled field" },
			{ name: "onValueChange", type: "(value: string) => void", description: "Called with the sanitised code after every edit that changes it" },
			{ name: "onComplete", type: "(code: string) => void", description: "Called once each time an edit takes the code to full length; never on mount" },
			{ name: "charset", type: "\"numeric\" | \"alphanumeric\"", default: "\"numeric\"", description: "Accepted characters; alphanumeric uppercases letters" },
			{ name: "error", type: "boolean", default: "false", description: "Sets aria-invalid and the soft error edge with red digits. Always pair it with visible message text linked through aria-describedby" },
			{ name: "aria-describedby", type: "string", description: "Id of the help or error text; forwarded to the input" },
			{ name: "disabled", type: "boolean", default: "false", description: "Disable the field" },
			{ name: "onFocus / onBlur", type: "(event: FocusEvent) => void", description: "Focus handlers on the input; blur also drops any uncommitted draft" },
		],
		examples: [
			{ title: "Basic", code: '<OtpInput label="Verification code" onComplete={verify} />' },
			{ title: "With an error", code: '<OtpInput label="Verification code" error aria-describedby="otp-error" />\n<p id="otp-error">That code didn\'t match.</p>' },
		],
		accessibilityNotes: [
			"One control: one tab stop, one name (label) and one value; a screen reader reads the code as typed",
			"The slots are aria-hidden drawings; only the input is focusable and it covers every slot, so any tap lands on it",
			"error sets aria-invalid=\"true\"; the red edge is decorative, so the error text must be visible and linked with aria-describedby (or announced from a role=\"alert\" region)",
			"autocomplete=\"one-time-code\" and inputmode let phones offer SMS codes and a numeric keypad",
		],
		commonMistakes: [
			"Setting error without visible message text — the soft edge alone is not an error message",
			"Building a six-input row instead — it breaks SMS autofill, paste, undo and screen readers",
			"Reading the length from a prop — it is the sum of groups",
			"Expecting a controlled parent to veto characters — the field sanitises first, then reports the cleaned code",
		],
	},
	{
		name: "HoverCard",
		description: "A one-line description card for a link, opened by hover after a delay, immediately on keyboard focus, and by a first tap on touch. The card is role=tooltip, linked with aria-describedby.",
		importStatement: 'import { HoverCard } from "@f0rbit/ui";',
		props: [
			{ name: "content", type: "JSX.Element", description: "The card's content: one non-interactive line (it is the trigger's description). Style it with .hover-card-strong, .hover-card-sep and .hover-card-mono" },
			{ name: "children", type: "JSX.Element", description: "The trigger, usually a link; its first element gets aria-describedby. HoverCard styles nothing on it" },
			{ name: "side", type: '"top" | "bottom"', default: '"bottom"', description: "Preferred side; the card flips to the other side when it doesn't fit" },
			{ name: "align", type: '"start" | "center" | "end"', default: '"start"', description: "Which trigger edge the card lines up with" },
			{ name: "openDelay", type: "number", default: "500", description: "ms of pointer hover before the card opens. Keyboard focus opens it immediately" },
			{ name: "closeDelay", type: "number", default: "300", description: "ms after the pointer has left both the trigger and the card before it closes" },
			{ name: "schedule", type: "(fn: () => void, ms: number) => () => void", description: "Injected timers (tests drive them manually); returns the cancel function" },
			{ name: "…span attrs", type: "JSX.HTMLAttributes<HTMLSpanElement>", description: "class and other attributes pass through to the root" },
		],
		examples: [
			{
				title: "A mention",
				code: '<HoverCard content={<><b class="hover-card-strong">Priya Raman</b><span>Platform lead</span></>}>\n  <a href="/people/priya">@priya</a>\n</HoverCard>',
			},
		],
		accessibilityNotes: [
			"The card is role=\"tooltip\" and always in the DOM (hidden while closed); the trigger's first element gets aria-describedby, so a screen reader reads the card as the link's description",
			"The trigger never gets aria-expanded or aria-haspopup: it stays a link",
			"Keyboard focus opens the card immediately; blur and Escape close it, and Escape inside a Modal closes the card first",
			"Touch: the first finger tap opens the card and the second follows the link; keyboard, mouse, pen and screen-reader activations are never held back",
		],
		compositionPatterns: [
			"Mentions in a feed: a link as the trigger and Avatar + name + role + local time in content",
			"Style the open trigger from .hover-card[data-open]; data-opened-by is hover, focus or tap",
		],
		commonMistakes: [
			"Putting a link or button inside content — the card is a description, so anything clickable belongs in a Popover",
			"Using it to label an icon button — use a Tooltip (instant, centred, short text)",
			"Expecting the trigger to be styled — HoverCard ships only the card surface",
		],
	},
	{
		name: "CommentThread",
		description: "Nested comments with inline replies, drafts that survive a failed send and a depth limit on phones.",
		importStatement: 'import { CommentThread, buildComments } from "@f0rbit/ui";',
		props: [
			{ name: "label", type: "string", description: "Accessible name of the region" },
			{ name: "items", type: "readonly CommentItem<T>[]", description: "The comment tree; buildComments turns flat rows into it" },
			{ name: "renderBody", type: "(body: T, id: string) => JSX.Element", description: "Renders one comment body" },
			{ name: "onComment", type: "(text: string) => void | Promise<void>", description: "Posts a new comment; omit to remove the button" },
			{ name: "onReply", type: "(parent: LiveComment<T>, text: string) => void | Promise<void>", description: "Sends a reply; omit to remove Reply" },
			{ name: "onDelete", type: "(comment: LiveComment<T>) => void | Promise<void>", description: "Deletes a comment marked canDelete, after a confirm step" },
			{ name: "actions", type: "(comment: LiveComment<T>) => readonly CommentAction[]", description: "Extra More menu entries, listed above Delete" },
			{ name: "collapse", type: '"replies" | "comment"', default: '"replies"', description: "What a toggle closes; comment moves it into the byline and hides the body too" },
			{ name: "collapsed", type: "readonly string[]", description: "Controlled closed branch ids" },
			{ name: "defaultCollapsed", type: "readonly string[]", description: "Initially closed branch ids" },
			{ name: "onCollapsedChange", type: "(ids: string[]) => void", description: "Called when a branch opens or closes" },
			{ name: "errorMessage", type: "(error: unknown) => string", description: "Message for a failed send" },
			{ name: "text", type: "Partial<CommentThreadText>", description: "Overrides for any string" },
		],
		examples: [
			{ title: "Read only", code: '<CommentThread label="Archive" items={items} renderBody={(body) => <p>{body}</p>} />' },
			{
				title: "Replies from flat rows",
				code: '<CommentThread\n  label="Booking conversation"\n  items={buildComments(rows)}\n  renderBody={(body) => <p>{body}</p>}\n  onReply={(parent, text) => api.reply(parent.id, text)}\n/>',
			},
		],
		accessibilityNotes: [
			"Nested lists of articles, not role=tree: every link and button is in Tab order",
			"Repeated buttons are named by author, such as Reply to Maya Chen",
			"Sending, failing and deleting keep focus inside the thread; a failed send focuses Retry",
		],
		compositionPatterns: [
			"Put it under the post or booking it belongs to, and show Skeleton while comments load",
			"Add an Edit entry through actions and swap what renderBody shows",
		],
		commonMistakes: [
			"Expecting the component to add or remove comments: update items before your promise resolves",
			"Leaving it in a shrink-to-fit parent without a width, where it collapses",
			"Treating canReply and canDelete as security: the server must check too",
			"Formatting relative time in the browser, so hydrated text differs from the server's",
		],
	},
];

export const componentsByName = new Map(components.map(c => [c.name, c]));

export const getComponent = (name: string): ComponentMeta | undefined => componentsByName.get(name);

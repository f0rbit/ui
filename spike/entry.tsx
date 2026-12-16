/**
 * Phase 0 spike barrel: the representative components only, imported from their
 * component files — NOT from src/index, which drags in every not-yet-ported
 * component. The scoped SSR/hydration runs (`--entry spike/entry.tsx`) and the
 * `UI_ENTRY=spike/entry.tsx` build point at this barrel. Per D3 it grows as
 * each Phase 1 unit lands and is deleted in task 1.5.
 */
export { Button, type ButtonProps, type ButtonVariant, type ButtonSize, type ButtonTone } from "../src/components/button";
export { Section, type SectionProps } from "../src/components/section";
export {
	Modal,
	ModalHeader,
	ModalTitle,
	ModalBody,
	ModalFooter,
	type ModalProps,
	type ModalPlacement,
	type ModalInitialFocus,
} from "../src/components/modal";
export { Popover, type PopoverProps, type PopoverTriggerProps, type PopoverPlacement } from "../src/components/popover";
export { Input, Textarea, Select, type InputProps, type TextareaProps, type SelectProps } from "../src/components/input";
export { Checkbox, type CheckboxProps } from "../src/components/checkbox";
export {
	Toolbar,
	ToolbarSeparator,
	type ToolbarProps,
	type ToolbarOrientation,
	type ToolbarSeparatorProps,
} from "../src/components/toolbar";
export {
	Tabs,
	TabList,
	Tab,
	TabPanel,
	type TabsProps,
	type TabListProps,
	type TabProps,
	type TabPanelProps,
} from "../src/components/tabs";

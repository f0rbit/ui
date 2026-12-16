/**
 * U7b palette + date unit barrel for the scoped D3 mid-port runs (`--entry
 * spike/units/u7b-palette-date/entry.tsx` and the `test:files` suite): imports the
 * unit's components from their files — NOT from src/index, which drags in every
 * not-yet-ported component. Merged back and deleted in task 1.3.
 */
export {
	CommandPalette,
	type CommandPaletteCommand,
	type CommandPaletteOrder,
	type CommandPaletteProps,
} from "../../../src/components/command-palette";
export { DatePicker, type DatePickerProps } from "../../../src/components/date-picker";

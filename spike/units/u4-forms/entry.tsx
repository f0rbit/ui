/**
 * U4 forms unit barrel for the scoped D3 mid-port runs (`--entry
 * spike/units/u4-forms/entry.tsx` and the `test:files` suite): imports the unit's
 * components from their files — NOT from src/index, which drags in every
 * not-yet-ported component. Merged back and deleted in task 1.3.
 */
export { NumberInput, snapValue, stepValue, type NumberInputProps } from "../../../src/components/number-input";
export {
	Slider,
	clampRange,
	type SliderProps,
	type SliderSingleProps,
	type SliderRangeProps,
} from "../../../src/components/slider";
export { RadioGroup, type RadioGroupProps, type RadioOption } from "../../../src/components/radio-group";
export {
	Splitter,
	clampSplit,
	splitFromPointer,
	type SplitterProps,
	type SplitterOrientation,
} from "../../../src/components/splitter";
export {
	FileDrop,
	partitionFiles,
	type FileDropProps,
	type FileRejection,
} from "../../../src/components/file-drop";

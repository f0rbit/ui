import { For, Show, createSignal, omit } from "solid-js";
import type { JSX } from "@solidjs/web";
import { Badge } from "./badge";
import { Input } from "./input";

export type ChipInputLayout = "above" | "below" | "left";

export type ChipInputProps = {
	value: string[];
	onChange: (value: string[]) => void;
	transform?: (input: string) => string;
	validate?: (input: string, current: string[]) => boolean;
	allowDuplicates?: boolean;
	addKeys?: string[];
	error?: boolean;
	/** Where to display the chips relative to the input. Default: "above" */
	layout?: ChipInputLayout;
} & Omit<JSX.InputHTMLAttributes<HTMLInputElement>, "value" | "onChange">;

export function ChipInput(props: ChipInputProps) {
	const rest = omit(
		props,
		"value",
		"onChange",
		"transform",
		"validate",
		"allowDuplicates",
		"addKeys",
		"error",
		"class",
		"disabled",
		"layout",
	);

	const [inputValue, setInputValue] = createSignal("");

	const transform = () => props.transform ?? ((s: string) => s.trim());
	const addKeys = () => props.addKeys ?? ["Enter"];
	const validate = () =>
		props.validate ??
		((s: string, current: string[]) => s.length > 0 && (props.allowDuplicates || !current.includes(s)));
	const layout = () => props.layout ?? "above";

	const addChip = () => {
		const transformed = transform()(inputValue());
		if (!validate()(transformed, props.value)) return;
		props.onChange([...props.value, transformed]);
		setInputValue("");
	};

	const removeChip = (index: number) => {
		props.onChange(props.value.filter((_, i) => i !== index));
	};

	const handleKeyDown: JSX.EventHandler<HTMLInputElement, KeyboardEvent> = (e) => {
		if (addKeys().includes(e.key)) {
			e.preventDefault();
			addChip();
		}
	};

	const chips = () => (
		<Show when={props.value.length > 0}>
			<div class="cluster">
				<For each={props.value}>
					{(chip, index) => (
						<Badge
							onRemove={
								props.disabled
									? undefined
									: () => {
											removeChip(index());
										}
							}
							removeLabel={`Remove ${chip}`}
						>
							{chip}
						</Badge>
					)}
				</For>
			</div>
		</Show>
	);

	const input = () => (
		<Input
			value={inputValue()}
			onInput={(e) => setInputValue(e.currentTarget.value)}
			onKeyDown={handleKeyDown}
			disabled={props.disabled}
			error={props.error}
			{...rest}
		/>
	);

	return (
		<div class={["chip-input", layout() === "left" && "chip-input-left", props.class]}>
			<Show when={layout() === "above"}>{chips()}</Show>
			<Show when={layout() === "left"}>{chips()}</Show>
			{input()}
			<Show when={layout() === "below"}>{chips()}</Show>
		</div>
	);
}

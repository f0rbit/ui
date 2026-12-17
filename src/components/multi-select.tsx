import { For, Show, createSignal } from "solid-js";
import type { JSX } from "@solidjs/web";
import { ariaBool } from "./aria";
import { Badge } from "./badge";
import { Button } from "./button";
import { Input } from "./input";
import { useAnchoredPanel, useDocumentListener, useElementListener } from "./overlay";

export type MultiSelectOption<T = string> = {
	value: T;
	label: string;
	description?: string;
	disabled?: boolean;
};

export type MultiSelectLayout = "left" | "right" | "below";

export type MultiSelectProps<T = string> = {
	options: MultiSelectOption<T>[];
	value: T[];
	onChange: (value: T[]) => void;
	placeholder?: string;
	addLabel?: string;
	doneLabel?: string;
	emptyMessage?: string;
	searchable?: boolean;
	searchPlaceholder?: string;
	max?: number;
	disabled?: boolean;
	class?: string;
	/** Where to display the button relative to the badges. Default: "right" */
	layout?: MultiSelectLayout;
	renderBadge?: (option: MultiSelectOption<T>) => JSX.Element;
	renderOption?: (option: MultiSelectOption<T>) => JSX.Element;
};

export function MultiSelect<T = string>(props: MultiSelectProps<T>) {
	const [open, setOpen] = createSignal(false);
	const [search, setSearch] = createSignal("");
	const [focusedIndex, setFocusedIndex] = createSignal(-1);

	let container_ref: HTMLDivElement | undefined;
	let trigger_ref: HTMLButtonElement | undefined;
	let search_input_ref: HTMLInputElement | undefined;
	let panel_ref: HTMLDivElement | undefined;

	const selectedSet = () => new Set(props.value);
	const isMaxReached = () => props.max !== undefined && props.value.length >= props.max;
	const layout = () => props.layout ?? "right";

	const selectedOptions = () => props.options.filter((opt) => selectedSet().has(opt.value));

	const availableOptions = () => {
		const selected = selectedSet();
		const query = search().toLowerCase();
		return props.options.filter((opt) => {
			if (selected.has(opt.value)) return false;
			if (query && !opt.label.toLowerCase().includes(query)) return false;
			return true;
		});
	};

	const toggleOption = (opt: MultiSelectOption<T>) => {
		if (opt.disabled) return;
		const selected = selectedSet();
		if (selected.has(opt.value)) {
			props.onChange(props.value.filter((v) => v !== opt.value));
		} else if (!isMaxReached()) {
			props.onChange([...props.value, opt.value]);
		}
	};

	const removeOption = (opt: MultiSelectOption<T>) => {
		if (props.disabled) return;
		props.onChange(props.value.filter((v) => v !== opt.value));
	};

	const handleToggleClick = () => {
		if (props.disabled) return;
		if (isMaxReached() && !open()) return; // Can't open if max reached
		setOpen(!open());
		setSearch("");
		setFocusedIndex(-1);
	};

	const close = () => {
		setOpen(false);
		setSearch("");
	};

	const handlePointerDown = (event: PointerEvent) => {
		if (!open()) return;
		if (container_ref?.contains(event.target as Node)) return;
		close();
	};

	const handleKeyDown = (event: KeyboardEvent) => {
		if (!open()) return;
		if (event.key === "Escape") {
			close();
			// Hold Escape here so a Modal's document listener doesn't close itself too.
			event.stopPropagation();
			return;
		}
		const opts = availableOptions();
		if (opts.length === 0) return;
		if (event.key === "ArrowDown") {
			event.preventDefault();
			setFocusedIndex((i) => (i + 1) % opts.length);
		} else if (event.key === "ArrowUp") {
			event.preventDefault();
			setFocusedIndex((i) => (i - 1 + opts.length) % opts.length);
		} else if (event.key === "Enter") {
			event.preventDefault();
			const idx = focusedIndex();
			if (idx >= 0 && idx < opts.length) toggleOption(opts[idx]);
		}
	};

	useDocumentListener("pointerdown", handlePointerDown);
	useElementListener(() => container_ref, "keydown", handleKeyDown);

	useAnchoredPanel({
		open,
		trigger: () => trigger_ref,
		panel: () => panel_ref,
		side: () => "bottom",
		align: () => "start",
		onShown: () => {
			if (props.searchable && search_input_ref) search_input_ref.focus();
		},
	});

	const badges = () => (
		<div class="cluster">
			<Show
				when={selectedOptions().length > 0}
				fallback={<span class="text-muted">{props.placeholder ?? "Nothing selected"}</span>}
			>
				<For each={selectedOptions()}>
					{(opt) => (
						<Badge
							onRemove={
								props.disabled
									? undefined
									: () => {
											removeOption(opt);
										}
							}
							removeLabel={`Remove ${opt.label}`}
						>
							{props.renderBadge ? props.renderBadge(opt) : opt.label}
						</Badge>
					)}
				</For>
			</Show>
		</div>
	);

	const button = () => (
		<Button
			ref={(el) => (trigger_ref = el)}
			variant="secondary"
			size="sm"
			onClick={handleToggleClick}
			disabled={props.disabled || (isMaxReached() && !open())}
			aria-expanded={ariaBool(open())}
			aria-haspopup="listbox"
		>
			{open() ? (props.doneLabel ?? "Done") : (props.addLabel ?? "Add")}
		</Button>
	);

	return (
		<div
			ref={(el) => (container_ref = el)}
			class={[
				"multi-select",
				"dropdown",
				{
					"multi-select-below": layout() === "below",
					"multi-select-left": layout() === "left",
					"multi-select-disabled": props.disabled,
				},
				props.class,
			]}
			role="listbox"
			aria-multiselectable="true"
			aria-disabled={props.disabled ? "true" : undefined}
		>
			<div class="multi-select-header">
				<Show when={layout() === "left"}>{button()}</Show>
				{badges()}
				<Show when={layout() === "right"}>{button()}</Show>
			</div>
			<Show when={layout() === "below"}>{button()}</Show>

			<Show when={open()}>
				<div ref={(el) => (panel_ref = el)} class="dropdown-menu multi-select-menu">
					<Show when={props.searchable}>
						<Input
							ref={(el) => (search_input_ref = el)}
							placeholder={props.searchPlaceholder ?? "Search..."}
							value={search()}
							onInput={(e) => {
								setSearch(e.currentTarget.value);
								setFocusedIndex(-1);
							}}
						/>
					</Show>
					<Show
						when={availableOptions().length > 0}
						fallback={<div class="multi-select-empty">{props.emptyMessage ?? "No options available"}</div>}
					>
						<For each={availableOptions()}>
							{(opt, index) => (
								<button
									type="button"
									class="dropdown-item"
									data-highlighted={index() === focusedIndex() ? "" : undefined}
									onClick={() => {
										toggleOption(opt);
									}}
									disabled={opt.disabled || (isMaxReached() && !selectedSet().has(opt.value))}
									role="option"
									aria-selected={ariaBool(selectedSet().has(opt.value))}
								>
									{props.renderOption ? (
										props.renderOption(opt)
									) : (
										<>
											<span>{opt.label}</span>
											<Show when={opt.description}>
												<span class="text-muted text-xs">{opt.description}</span>
											</Show>
										</>
									)}
								</button>
							)}
						</For>
					</Show>
				</div>
			</Show>
		</div>
	);
}

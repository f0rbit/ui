import { type JSX, For, Show, createSignal, splitProps } from "solid-js";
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
	const [local] = splitProps(props, [
		"options",
		"value",
		"onChange",
		"placeholder",
		"addLabel",
		"doneLabel",
		"emptyMessage",
		"searchable",
		"searchPlaceholder",
		"max",
		"disabled",
		"class",
		"layout",
		"renderBadge",
		"renderOption",
	]);

	const [open, setOpen] = createSignal(false);
	const [search, setSearch] = createSignal("");
	const [focusedIndex, setFocusedIndex] = createSignal(-1);

	let container_ref: HTMLDivElement | undefined;
	let trigger_ref: HTMLButtonElement | undefined;
	let search_input_ref: HTMLInputElement | undefined;
	let panel_ref: HTMLDivElement | undefined;

	const selectedSet = () => new Set(local.value);
	const isMaxReached = () => local.max !== undefined && local.value.length >= local.max;
	const layout = () => local.layout ?? "right";

	const selectedOptions = () => local.options.filter((opt) => selectedSet().has(opt.value));

	const availableOptions = () => {
		const selected = selectedSet();
		const query = search().toLowerCase();
		return local.options.filter((opt) => {
			if (selected.has(opt.value)) return false;
			if (query && !opt.label.toLowerCase().includes(query)) return false;
			return true;
		});
	};

	const toggleOption = (opt: MultiSelectOption<T>) => {
		if (opt.disabled) return;
		const selected = selectedSet();
		if (selected.has(opt.value)) {
			local.onChange(local.value.filter((v) => v !== opt.value));
		} else if (!isMaxReached()) {
			local.onChange([...local.value, opt.value]);
		}
	};

	const removeOption = (opt: MultiSelectOption<T>) => {
		if (local.disabled) return;
		local.onChange(local.value.filter((v) => v !== opt.value));
	};

	const handleToggleClick = () => {
		if (local.disabled) return;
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
			if (local.searchable && search_input_ref) search_input_ref.focus();
		},
	});

	const containerClass = () => {
		const parts = ["multi-select", "dropdown"];
		if (layout() === "below") parts.push("multi-select-below");
		if (layout() === "left") parts.push("multi-select-left");
		if (local.disabled) parts.push("multi-select-disabled");
		if (local.class) parts.push(local.class);
		return parts.join(" ");
	};

	const badges = () => (
		<div class="cluster">
			<Show
				when={selectedOptions().length > 0}
				fallback={<span class="text-muted">{local.placeholder ?? "Nothing selected"}</span>}
			>
				<For each={selectedOptions()}>
					{(opt) => (
						<Badge
							onRemove={
								local.disabled
									? undefined
									: () => {
											removeOption(opt);
										}
							}
							removeLabel={`Remove ${opt.label}`}
						>
							{local.renderBadge ? local.renderBadge(opt) : opt.label}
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
			disabled={local.disabled || (isMaxReached() && !open())}
			aria-expanded={open()}
			aria-haspopup="listbox"
		>
			{open() ? (local.doneLabel ?? "Done") : (local.addLabel ?? "Add")}
		</Button>
	);

	return (
		<div
			ref={(el) => (container_ref = el)}
			class={containerClass()}
			role="listbox"
			aria-multiselectable="true"
			aria-disabled={local.disabled}
		>
			<div class="multi-select-header">
				<Show when={layout() === "left"}>{button()}</Show>
				{badges()}
				<Show when={layout() === "right"}>{button()}</Show>
			</div>
			<Show when={layout() === "below"}>{button()}</Show>

			<Show when={open()}>
				<div ref={(el) => (panel_ref = el)} class="dropdown-menu multi-select-menu">
					<Show when={local.searchable}>
						<Input
							ref={(el) => (search_input_ref = el)}
							placeholder={local.searchPlaceholder ?? "Search..."}
							value={search()}
							onInput={(e) => {
								setSearch(e.currentTarget.value);
								setFocusedIndex(-1);
							}}
						/>
					</Show>
					<Show
						when={availableOptions().length > 0}
						fallback={<div class="multi-select-empty">{local.emptyMessage ?? "No options available"}</div>}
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
									aria-selected={selectedSet().has(opt.value)}
								>
									{local.renderOption ? (
										local.renderOption(opt)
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

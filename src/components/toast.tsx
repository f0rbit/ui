import { type JSX, For, Show, createSignal, splitProps } from "solid-js";
import { isServer } from "solid-js/web";
import { Button } from "./button";

export type ToastTone = "info" | "success" | "warning" | "error" | "neutral";

export type ToastAction = {
	label: string;
	onClick: () => void;
};

export type ToastOptions = {
	tone?: ToastTone;
	title: string;
	body?: string;
	action?: ToastAction;
	/** Milliseconds before auto-dismiss. `0` keeps the toast until dismissed. Default 5000. */
	duration?: number;
};

export type ToastItem = ToastOptions & { id: string };

export type ToasterProps = {
	/** Accessible name of the notification region. */
	label?: string;
} & JSX.HTMLAttributes<HTMLElement>;

const DEFAULT_DURATION = 5000;

const [toasts, setToasts] = createSignal<ToastItem[]>([]);
const timers = new Map<string, ReturnType<typeof setTimeout>>();
let next_id = 0;

/** Removes a toast by id. */
export function dismissToast(id: string): void {
	const timer = timers.get(id);
	if (timer !== undefined) clearTimeout(timer);
	timers.delete(id);
	setToasts((list) => list.filter((item) => item.id !== id));
}

/** Queues a toast for every mounted `<Toaster/>`. A no-op on the server; returns the toast id in the browser. */
export function toast(options: ToastOptions): string | undefined {
	if (isServer) return undefined;
	next_id += 1;
	const id = `toast-${String(next_id)}`;
	setToasts((list) => [...list, { ...options, id }]);
	const duration = options.duration ?? DEFAULT_DURATION;
	if (duration > 0 && Number.isFinite(duration)) {
		timers.set(
			id,
			setTimeout(() => {
				dismissToast(id);
			}, duration),
		);
	}
	return id;
}

const iconPaths: Record<ToastTone, JSX.Element> = {
	success: <path d="M20 6 9 17l-5-5" />,
	info: (
		<>
			<circle cx="12" cy="12" r="10" />
			<path d="M12 16v-4M12 8h.01" />
		</>
	),
	neutral: (
		<>
			<circle cx="12" cy="12" r="10" />
			<path d="M12 16v-4M12 8h.01" />
		</>
	),
	warning: <path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3M12 9v4M12 17h.01" />,
	error: (
		<>
			<circle cx="12" cy="12" r="10" />
			<path d="m15 9-6 6M9 9l6 6" />
		</>
	),
};

function ToastView(props: { item: ToastItem }) {
	const tone = () => props.item.tone ?? "neutral";
	const urgent = () => tone() === "error" || tone() === "warning";

	return (
		<li class={`toast toast-${tone()}`} role={urgent() ? "alert" : "status"}>
			<svg
				class="toast-icon"
				xmlns="http://www.w3.org/2000/svg"
				width="16"
				height="16"
				viewBox="0 0 24 24"
				fill="none"
				stroke="currentColor"
				stroke-width="2"
				stroke-linecap="round"
				stroke-linejoin="round"
				aria-hidden="true"
			>
				{iconPaths[tone()]}
			</svg>
			<div class="toast-content">
				<div class="toast-title">{props.item.title}</div>
				<Show when={props.item.body}>
					<div class="toast-body">{props.item.body}</div>
				</Show>
			</div>
			<Show when={props.item.action}>
				{(action) => (
					<Button
						variant="ghost"
						size="sm"
						type="button"
						class="toast-action"
						onClick={() => {
							action().onClick();
							dismissToast(props.item.id);
						}}
					>
						{action().label}
					</Button>
				)}
			</Show>
			<Button
				variant="ghost"
				size="sm"
				icon
				label="Dismiss notification"
				type="button"
				class="toast-dismiss"
				onClick={() => {
					dismissToast(props.item.id);
				}}
			>
				<svg
					xmlns="http://www.w3.org/2000/svg"
					width="14"
					height="14"
					viewBox="0 0 24 24"
					fill="none"
					stroke="currentColor"
					stroke-width="2"
					stroke-linecap="round"
					stroke-linejoin="round"
					aria-hidden="true"
				>
					<path d="M18 6 6 18M6 6l12 12" />
				</svg>
			</Button>
		</li>
	);
}

/** The fixed notification region. Mount once per page; `toast()` feeds it. */
export function Toaster(props: ToasterProps) {
	const [local, rest] = splitProps(props, ["label", "class"]);

	return (
		<section class={`toaster ${local.class ?? ""}`.trim()} aria-label={local.label ?? "Notifications"} {...rest}>
			<ol class="toaster-list">
				<For each={toasts()}>{(item) => <ToastView item={item} />}</For>
			</ol>
		</section>
	);
}

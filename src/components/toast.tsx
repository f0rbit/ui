import { Errored, For, Loading, Show, createMemo, createSignal, omit } from "solid-js";
import { isServer, type JSX } from "@solidjs/web";
import { Button } from "./button";
import { IconClose } from "./icon";
import { Spinner } from "./spinner";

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

export type ToastItem = ToastOptions & {
	id: string;
	/** Present when the item came from `toastPromise`; its view renders through `<Loading>`/`<Errored>`. */
	promise?: Promise<unknown>;
	success?: ToastPromiseMessage<unknown>;
	error?: ToastPromiseMessage<unknown>;
};

/**
 * One `toastPromise` message: a string shorthand for `{ title }`, full options, or a function of the settled value.
 */
export type ToastPromiseMessage<T> =
	| string
	| Omit<ToastOptions, "tone">
	| ((value: T) => string | Omit<ToastOptions, "tone">);

export type ToastPromiseOptions<T> = {
	/** Shown while the promise is in flight; it never auto-dismisses. */
	loading: string | Omit<ToastOptions, "tone" | "duration">;
	/** Shown when the promise resolves; auto-dismisses like any toast. */
	success: ToastPromiseMessage<T>;
	/** Shown when the promise rejects; auto-dismisses like any toast. */
	error: ToastPromiseMessage<unknown>;
};

type ToastPromisePhase = "loading" | "success" | "error";

/** A promise-backed item as stored: the plain toast options are its loading display, and the promise and settled messages are always present. */
type ToastPromiseItem = ToastItem & {
	promise: Promise<unknown>;
	success: ToastPromiseMessage<unknown>;
	error: ToastPromiseMessage<unknown>;
};

export type ToasterProps = {
	/** Accessible name of the notification region. */
	label?: string;
} & JSX.HTMLAttributes<HTMLElement>;

const DEFAULT_DURATION = 5000;

const [toasts, setToasts] = createSignal<ToastItem[]>([]);
const [promisePhases, setPromisePhases] = createSignal<Record<string, ToastPromisePhase | undefined>>({});
const timers = new Map<string, ReturnType<typeof setTimeout>>();
const promiseLive = new Set<string>();
let next_id = 0;

function startTimer(id: string, duration: number): void {
	if (duration > 0 && Number.isFinite(duration)) {
		timers.set(
			id,
			setTimeout(() => {
				dismissToast(id);
			}, duration),
		);
	}
}

/** Removes a toast by id. */
export function dismissToast(id: string): void {
	const timer = timers.get(id);
	if (timer !== undefined) clearTimeout(timer);
	timers.delete(id);
	promiseLive.delete(id);
	setToasts((list) => list.filter((item) => item.id !== id));
	setPromisePhases((map) => {
		if (map[id] === undefined) return map;
		return { ...map, [id]: undefined };
	});
}

/** Queues a toast for every mounted `<Toaster/>`. A no-op on the server; returns the toast id in the browser. */
export function toast(options: ToastOptions): string | undefined {
	if (isServer) return undefined;
	next_id += 1;
	const id = `toast-${String(next_id)}`;
	setToasts((list) => [...list, { ...options, id }]);
	startTimer(id, options.duration ?? DEFAULT_DURATION);
	return id;
}

/** Resolves a toastPromise message to its options; a bare string is shorthand for `{ title }`. */
function resolveMessage<T>(message: ToastPromiseMessage<T>, value: T): Omit<ToastOptions, "tone"> {
	const resolved = typeof message === "function" ? message(value) : message;
	return typeof resolved === "string" ? { title: resolved } : resolved;
}

/** Resolves the loading message the same way; it has no duration, because a loading toast never auto-dismisses. */
function resolveLoadingOptions(
	message: string | Omit<ToastOptions, "tone" | "duration">,
): Omit<ToastOptions, "tone" | "duration"> {
	return typeof message === "string" ? { title: message } : message;
}

/** The stored message is keyed by `unknown`; the value it is called with is the promised `T` at runtime. */
function toStoredMessage<T>(message: ToastPromiseMessage<T>): ToastPromiseMessage<unknown> {
	return typeof message === "function" ? (value: unknown) => message(value as T) : message;
}

function isPromiseItem(item: ToastItem): item is ToastPromiseItem {
	return item.promise !== undefined;
}

/**
 * Applies a settled state to a promise-backed toast: the phase (for the shell's tone and role) and the
 * settle duration timer. A loading toast has no timer, and an item dismissed before settling is skipped.
 */
function settlePromiseToast(item: ToastPromiseItem, phase: "success" | "error", arg: unknown): void {
	if (!promiseLive.has(item.id)) return;
	promiseLive.delete(item.id);
	setPromisePhases((map) => ({ ...map, [item.id]: phase }));
	const options = resolveMessage(phase === "success" ? item.success : item.error, arg);
	startTimer(item.id, options.duration ?? DEFAULT_DURATION);
}

/**
 * Shows a loading toast for `promise` and swaps it in place for the success or error message when it
 * settles. A no-op on the server; returns the toast id in the browser, so the caller can dismiss it.
 */
export function toastPromise<T>(promise: Promise<T>, options: ToastPromiseOptions<T>): string | undefined {
	if (isServer) return undefined;
	next_id += 1;
	const id = `toast-${String(next_id)}`;
	const item: ToastPromiseItem = {
		id,
		...resolveLoadingOptions(options.loading),
		promise,
		success: toStoredMessage(options.success),
		error: toStoredMessage(options.error),
	};
	promiseLive.add(id);
	setToasts((list) => [...list, item]);
	promise.then(
		(value) => {
			settlePromiseToast(item, "success", value);
		},
		(reason: unknown) => {
			settlePromiseToast(item, "error", reason);
		},
	);
	return id;
}

const iconPaths: Record<ToastTone, () => JSX.Element> = {
	success: () => <path d="M20 6 9 17l-5-5" />,
	info: () => (
		<>
			<circle cx="12" cy="12" r="10" />
			<path d="M12 16v-4M12 8h.01" />
		</>
	),
	neutral: () => (
		<>
			<circle cx="12" cy="12" r="10" />
			<path d="M12 16v-4M12 8h.01" />
		</>
	),
	warning: () => <path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3M12 9v4M12 17h.01" />,
	error: () => (
		<>
			<circle cx="12" cy="12" r="10" />
			<path d="m15 9-6 6M9 9l6 6" />
		</>
	),
};

function ToastIcon(props: { tone: ToastTone }) {
	return (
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
			{iconPaths[props.tone]()}
		</svg>
	);
}

function ToastView(props: { item: ToastItem }) {
	const tone = () => props.item.tone ?? "neutral";
	const urgent = () => tone() === "error" || tone() === "warning";

	return (
		<li class={["toast", `toast-${tone()}`]} role={urgent() ? "alert" : "status"}>
			<ToastIcon tone={tone()} />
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
				<IconClose size={14} />
			</Button>
		</li>
	);
}

/** The state-dependent body of a promise-backed toast: leading indicator, title/body and per-state action. */
function ToastPromiseBody(props: {
	item: ToastPromiseItem;
	options: Omit<ToastOptions, "tone">;
	leading: JSX.Element;
}) {
	return (
		<>
			{props.leading}
			<div class="toast-content">
				<div class="toast-title">{props.options.title}</div>
				<Show when={props.options.body}>
					<div class="toast-body">{props.options.body}</div>
				</Show>
			</div>
			<Show when={props.options.action}>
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
		</>
	);
}

/**
 * A toast created by `toastPromise`: the promise settles through `<Loading>`/`<Errored>` inside the
 * item, so the same `<li>` swaps its body in place. The shell's tone and role follow the settled
 * phase; the boundary itself replaces only the wrapped region, so the phase comes from the settle
 * mirror rather than from reading the pending memo (a first-load read suspends).
 */
function ToastPromiseView(props: { item: ToastPromiseItem }) {
	const settled = createMemo(() => props.item.promise);
	const phase = (): ToastPromisePhase => promisePhases()[props.item.id] ?? "loading";
	const tone = (): ToastTone => {
		const state = phase();
		return state === "loading" ? "neutral" : state;
	};
	const urgent = () => tone() === "error" || tone() === "warning";

	return (
		<li class={["toast", `toast-${tone()}`]} role={urgent() ? "alert" : "status"}>
			<Errored
				fallback={(error) => (
					<ToastPromiseBody
						item={props.item}
						options={resolveMessage(props.item.error, error())}
						leading={<ToastIcon tone="error" />}
					/>
				)}
			>
				<Loading
					fallback={
						<ToastPromiseBody item={props.item} options={props.item} leading={<Spinner class="toast-icon" />} />
					}
				>
					<ToastPromiseBody
						item={props.item}
						options={resolveMessage(props.item.success, settled())}
						leading={<ToastIcon tone="success" />}
					/>
				</Loading>
			</Errored>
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
				<IconClose size={14} />
			</Button>
		</li>
	);
}

/** The fixed notification region. Mount once per page; `toast()` feeds it. */
export function Toaster(props: ToasterProps) {
	const rest = omit(props, "label", "class");

	return (
		<section class={["toaster", props.class]} aria-label={props.label ?? "Notifications"} {...rest}>
			<ol class="toaster-list">
				<For each={toasts()}>
					{(item) => (isPromiseItem(item) ? <ToastPromiseView item={item} /> : <ToastView item={item} />)}
				</For>
			</ol>
		</section>
	);
}

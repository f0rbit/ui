import { Show, omit } from "solid-js";
import type { JSX } from "@solidjs/web";
import { Button } from "./button";
import { IconClose } from "./icon";
import { isPresent, slot } from "./slot";

export type BannerTone = "info" | "success" | "warning" | "error" | "neutral";
export type BannerSize = "md" | "compact";

export type BannerProps = {
	tone?: BannerTone;
	title?: JSX.Element;
	/** Buttons inside inherit the tone via `--btn-tone`; use `variant="primary"` for the tinted action. */
	actions?: JSX.Element;
	/** Renders a tone-coloured ghost ✕ when set. */
	onDismiss?: () => void;
	dismissLabel?: string;
	size?: BannerSize;
	children?: JSX.Element;
} & Omit<JSX.HTMLAttributes<HTMLDivElement>, "title">;

/** Soft 70% oklab mix: clearly tinted, a step quieter than the title and the action. */
export const bannerToneVars = (tone: BannerTone): Record<string, string> => ({
	"--tone-fg": `var(--${tone}-fg)`,
	"--tone-body": `color-mix(in oklab, var(--${tone}-fg) 70%, var(--fg-muted))`,
	"--btn-tone": `var(--${tone}-fg)`,
});

// Factories, not nodes: a module-level JSX element is one DOM node that each new mount steals from the last.
const iconPaths: Record<BannerTone, () => JSX.Element> = {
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
	success: () => (
		<>
			<circle cx="12" cy="12" r="10" />
			<path d="m9 12 2 2 4-4" />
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

function BannerIcon(props: { tone: BannerTone }) {
	return (
		<svg
			class="banner-icon"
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

const countActions = (nodes: unknown[]) => nodes.filter(isPresent).length;

export function Banner(props: BannerProps) {
	const rest = omit(
		props,
		"tone",
		"title",
		"actions",
		"onDismiss",
		"dismissLabel",
		"size",
		"children",
		"class",
		"style",
	);
	const tone = () => props.tone ?? "neutral";
	const title = slot(() => props.title);
	const body = slot(() => props.children);
	const actions = slot(() => props.actions);
	const stacked = () => countActions(actions.toArray()) >= 3;

	const classes = () => [
		"banner",
		`banner-${tone()}`,
		{ "banner-compact": props.size === "compact", "banner-stacked": stacked() },
		props.class,
	];

	const style = (): JSX.CSSProperties | string => {
		const vars = bannerToneVars(tone());
		const localStyle = props.style;
		if (typeof localStyle === "string") {
			const declarations = Object.entries(vars).map(([name, value]) => `${name}:${value}`);
			return [localStyle, ...declarations].join(";");
		}
		if (localStyle !== undefined && localStyle !== false) return { ...localStyle, ...vars };
		return vars;
	};

	const role = () => (tone() === "warning" || tone() === "error" ? "alert" : "status");

	return (
		<div class={classes()} style={style()} role={role()} {...rest}>
			<div class="banner-inner">
				<BannerIcon tone={tone()} />
				<Show when={title.filled()}>
					<div class="banner-title">{title()}</div>
				</Show>
				<Show when={body.filled()}>
					<div class="banner-body">{body()}</div>
				</Show>
				<Show when={actions.filled()}>
					<div class="banner-actions">{actions()}</div>
				</Show>
				<Show when={props.onDismiss}>
					{(dismiss) => (
						<Button
							variant="ghost"
							size="sm"
							icon
							label={props.dismissLabel ?? "Dismiss"}
							class="banner-dismiss"
							type="button"
							onClick={() => {
								dismiss()();
							}}
						>
							<IconClose size={14} />
						</Button>
					)}
				</Show>
			</div>
		</div>
	);
}

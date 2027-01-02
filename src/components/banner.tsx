import { Show, omit } from "solid-js";
import type { JSX } from "@solidjs/web";
import { Button } from "./button";
import { IconClose, Svg } from "./icon";
import type { IconName } from "./icon-paths";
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

const bannerIcons = {
	info: "info",
	neutral: "info",
	success: "circle-check",
	warning: "triangle-alert",
	error: "circle-x",
} as const satisfies Record<BannerTone, IconName>;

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
				<Svg class="banner-icon" name={bannerIcons[tone()]} />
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

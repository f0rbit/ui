import { createSignal, For, omit, Show } from "solid-js";
import type { JSX } from "@solidjs/web";

export type AvatarSize = "sm" | "md" | "lg";

export type AvatarProps = {
	/** Image URL; falls back to initials when absent or when it fails to load */
	src?: string;
	/** Full name — the accessible name and the source of the initials */
	name: string;
	size?: AvatarSize;
} & JSX.HTMLAttributes<HTMLSpanElement>;

const sizeClasses: Record<AvatarSize, string | undefined> = {
	sm: "avatar-sm",
	md: undefined,
	lg: "avatar-lg",
};

export function initials(name: string): string {
	const words = name
		.trim()
		.split(/[\s._-]+/)
		.filter(Boolean);
	if (words.length === 0) return "?";
	if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
	return (words[0].charAt(0) + words[words.length - 1].charAt(0)).toUpperCase();
}

export function Avatar(props: AvatarProps) {
	const rest = omit(props, "src", "name", "size", "class");
	const [broken, setBroken] = createSignal<string | undefined>(undefined);

	const showImage = () => props.src !== undefined && props.src !== "" && broken() !== props.src;
	const avatarClass = () => ["avatar", sizeClasses[props.size ?? "md"], props.class];

	return (
		<Show
			when={showImage()}
			fallback={
				<span class={avatarClass()} role="img" aria-label={props.name} title={props.name} {...rest}>
					<span aria-hidden="true">{initials(props.name)}</span>
				</span>
			}
		>
			<span class={avatarClass()} title={props.name} {...rest}>
				<img
					class="avatar-image"
					src={props.src}
					alt={props.name}
					onError={() => {
						setBroken(props.src);
					}}
				/>
			</span>
		</Show>
	);
}

export type AvatarGroupItem = {
	name: string;
	src?: string;
};

export type AvatarGroupProps = {
	items: AvatarGroupItem[];
	/** Avatars shown before collapsing the rest into "+N" (default 3) */
	max?: number;
	size?: AvatarSize;
	/** Accessible name for the group */
	label?: string;
} & JSX.HTMLAttributes<HTMLDivElement>;

export function AvatarGroup(props: AvatarGroupProps) {
	const rest = omit(props, "items", "max", "size", "label", "class");

	const limit = () => Math.max(0, props.max ?? 3);
	const shown = () => props.items.slice(0, limit());
	const hidden = () => props.items.slice(limit());

	return (
		<div class={["avatar-group", props.class]} role="group" aria-label={props.label} {...rest}>
			<For each={shown()}>{(item) => <Avatar name={item.name} src={item.src} size={props.size} />}</For>
			<Show when={hidden().length > 0}>
				<span
					class={["avatar", sizeClasses[props.size ?? "md"], "avatar-overflow"]}
					role="img"
					aria-label={`${String(hidden().length)} more: ${hidden()
						.map((item) => item.name)
						.join(", ")}`}
					title={hidden()
						.map((item) => item.name)
						.join(", ")}
				>
					<span aria-hidden="true">+{hidden().length}</span>
				</span>
			</Show>
		</div>
	);
}

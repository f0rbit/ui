import { createSignal, For, type JSX, Show, splitProps } from "solid-js";

export type AvatarSize = "sm" | "md" | "lg";

export type AvatarProps = {
	/** Image URL; falls back to initials when absent or when it fails to load */
	src?: string;
	/** Full name — the accessible name and the source of the initials */
	name: string;
	size?: AvatarSize;
} & JSX.HTMLAttributes<HTMLSpanElement>;

const sizeClasses: Record<AvatarSize, string> = {
	sm: "avatar-sm",
	md: "",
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

function avatarClasses(size: AvatarSize | undefined, extra?: string): string {
	const parts = ["avatar"];
	const cls = sizeClasses[size ?? "md"];
	if (cls) parts.push(cls);
	if (extra) parts.push(extra);
	return parts.join(" ");
}

export function Avatar(props: AvatarProps) {
	const [local, rest] = splitProps(props, ["src", "name", "size", "class"]);
	const [broken, setBroken] = createSignal<string | undefined>(undefined);

	const showImage = () => local.src !== undefined && local.src !== "" && broken() !== local.src;

	return (
		<Show
			when={showImage()}
			fallback={
				<span
					class={avatarClasses(local.size, local.class)}
					role="img"
					aria-label={local.name}
					title={local.name}
					{...rest}
				>
					<span aria-hidden="true">{initials(local.name)}</span>
				</span>
			}
		>
			<span class={avatarClasses(local.size, local.class)} title={local.name} {...rest}>
				<img
					class="avatar-image"
					src={local.src}
					alt={local.name}
					onError={() => {
						setBroken(local.src);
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
	const [local, rest] = splitProps(props, ["items", "max", "size", "label", "class"]);

	const limit = () => Math.max(0, local.max ?? 3);
	const shown = () => local.items.slice(0, limit());
	const hidden = () => local.items.slice(limit());
	const classes = () => (local.class ? `avatar-group ${local.class}` : "avatar-group");

	return (
		<div class={classes()} role="group" aria-label={local.label} {...rest}>
			<For each={shown()}>{(item) => <Avatar name={item.name} src={item.src} size={local.size} />}</For>
			<Show when={hidden().length > 0}>
				<span
					class={avatarClasses(local.size, "avatar-overflow")}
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

import { omit } from "solid-js";
import type { JSX } from "@solidjs/web";

export type IconProps = { size?: number | string } & JSX.SvgSVGAttributes<SVGSVGElement>;

export function Svg(props: IconProps) {
	const rest = omit(props, "size", "class", "children");

	const size = () => props.size ?? 16;

	return (
		<svg
			xmlns="http://www.w3.org/2000/svg"
			viewBox="0 0 24 24"
			width={size()}
			height={size()}
			fill="none"
			stroke="currentColor"
			stroke-width="2"
			stroke-linecap="round"
			stroke-linejoin="round"
			aria-hidden="true"
			class={["icon", props.class]}
			{...rest}
		>
			{props.children}
		</svg>
	);
}

export function IconClose(props: IconProps) {
	return (
		<Svg {...props}>
			<path d="M18 6 6 18M6 6l12 12" />
		</Svg>
	);
}

export function IconMinus(props: IconProps) {
	return (
		<Svg {...props}>
			<path d="M5 12h14" />
		</Svg>
	);
}

export function IconPlus(props: IconProps) {
	return (
		<Svg {...props}>
			<path d="M5 12h14" />
			<path d="M12 5v14" />
		</Svg>
	);
}

export function IconChevronLeft(props: IconProps) {
	return (
		<Svg {...props}>
			<path d="m15 18-6-6 6-6" />
		</Svg>
	);
}

export function IconChevronRight(props: IconProps) {
	return (
		<Svg {...props}>
			<path d="m9 18 6-6-6-6" />
		</Svg>
	);
}

export function IconCalendar(props: IconProps) {
	return (
		<Svg {...props}>
			<path d="M8 2v4" />
			<path d="M16 2v4" />
			<rect width="18" height="18" x="3" y="4" rx="2" />
			<path d="M3 10h18" />
		</Svg>
	);
}

export function IconArrowUp(props: IconProps) {
	return (
		<Svg {...props}>
			<path d="M12 19V5" />
			<path d="m5 12 7-7 7 7" />
		</Svg>
	);
}

export function IconArrowDown(props: IconProps) {
	return (
		<Svg {...props}>
			<path d="M12 5v14" />
			<path d="m19 12-7 7-7-7" />
		</Svg>
	);
}

export function IconCopy(props: IconProps) {
	return (
		<Svg {...props}>
			<rect width="13" height="13" x="9" y="9" rx="2" />
			<path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
		</Svg>
	);
}

export function IconLink(props: IconProps) {
	return (
		<Svg {...props}>
			<path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" />
			<path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" />
		</Svg>
	);
}

export function IconCheck(props: IconProps) {
	return (
		<Svg {...props}>
			<path d="M20 6 9 17l-5-5" />
		</Svg>
	);
}

export function IconMoon(props: IconProps) {
	return (
		<Svg {...props}>
			<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z" />
		</Svg>
	);
}

export function IconSearch(props: IconProps) {
	return (
		<Svg {...props}>
			<circle cx="11" cy="11" r="8" />
			<path d="m21 21-4.3-4.3" />
		</Svg>
	);
}

export function IconMore(props: IconProps) {
	return (
		<Svg {...props}>
			<circle cx="5" cy="12" r="1" />
			<circle cx="12" cy="12" r="1" />
			<circle cx="19" cy="12" r="1" />
		</Svg>
	);
}

export function IconExternal(props: IconProps) {
	return (
		<Svg {...props}>
			<path d="M15 3h6v6M10 14 21 3M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />
		</Svg>
	);
}

export type IconBookmarkProps = IconProps & { filled?: boolean };

export function IconBookmark(props: IconBookmarkProps) {
	const rest = omit(props, "filled");

	return (
		<Svg {...rest} fill={props.filled ? "currentColor" : "none"}>
			<path d="m19 21-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z" />
		</Svg>
	);
}

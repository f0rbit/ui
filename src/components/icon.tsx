import { omit } from "solid-js";
import type { JSX } from "@solidjs/web";
import { type IconName, iconPaths } from "./icon-paths";

export type IconProps = {
	size?: number | string;
	/** Names the glyph for assistive technology. Without it the icon is hidden from it. */
	label?: string;
} & JSX.SvgSVGAttributes<SVGSVGElement>;

export function Svg(props: IconProps & { name: IconName }) {
	const rest = omit(props, "size", "label", "name", "class", "children");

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
			aria-hidden={props.label ? undefined : "true"}
			role={props.label ? "img" : undefined}
			aria-label={props.label}
			class={["icon", props.class]}
			{...rest}
			innerHTML={iconPaths[props.name]}
		/>
	);
}

export function IconClose(props: IconProps) {
	return <Svg {...props} name="x" />;
}

export function IconMinus(props: IconProps) {
	return <Svg {...props} name="minus" />;
}

export function IconPlus(props: IconProps) {
	return <Svg {...props} name="plus" />;
}

export function IconChevronLeft(props: IconProps) {
	return <Svg {...props} name="chevron-left" />;
}

export function IconChevronRight(props: IconProps) {
	return <Svg {...props} name="chevron-right" />;
}

export function IconCalendar(props: IconProps) {
	return <Svg {...props} name="calendar" />;
}

export function IconArrowUp(props: IconProps) {
	return <Svg {...props} name="arrow-up" />;
}

export function IconArrowDown(props: IconProps) {
	return <Svg {...props} name="arrow-down" />;
}

export function IconArrowLeft(props: IconProps) {
	return <Svg {...props} name="arrow-left" />;
}

export function IconArrowRight(props: IconProps) {
	return <Svg {...props} name="arrow-right" />;
}

export function IconArrowUpRight(props: IconProps) {
	return <Svg {...props} name="arrow-up-right" />;
}

export function IconArrowLeftRight(props: IconProps) {
	return <Svg {...props} name="arrow-left-right" />;
}

export function IconArrowBigUp(props: IconProps) {
	return <Svg {...props} name="arrow-big-up" />;
}

export function IconCornerDownLeft(props: IconProps) {
	return <Svg {...props} name="corner-down-left" />;
}

export function IconCommand(props: IconProps) {
	return <Svg {...props} name="command" />;
}

export function IconTriangleAlert(props: IconProps) {
	return <Svg {...props} name="triangle-alert" />;
}

export function IconInfo(props: IconProps) {
	return <Svg {...props} name="info" />;
}

export function IconPencil(props: IconProps) {
	return <Svg {...props} name="pencil" />;
}

export function IconFolder(props: IconProps) {
	return <Svg {...props} name="folder" />;
}

export function IconTrash(props: IconProps) {
	return <Svg {...props} name="trash-2" />;
}

export function IconCopy(props: IconProps) {
	return <Svg {...props} name="copy" />;
}

export function IconLink(props: IconProps) {
	return <Svg {...props} name="link" />;
}

export function IconCheck(props: IconProps) {
	return <Svg {...props} name="check" />;
}

export function IconMoon(props: IconProps) {
	return <Svg {...props} name="moon" />;
}

export function IconSearch(props: IconProps) {
	return <Svg {...props} name="search" />;
}

export function IconMore(props: IconProps) {
	return <Svg {...props} name="ellipsis" />;
}

export function IconExternal(props: IconProps) {
	return <Svg {...props} name="external-link" />;
}

export type IconBookmarkProps = IconProps & { filled?: boolean };

export function IconBookmark(props: IconBookmarkProps) {
	const rest = omit(props, "filled");

	return <Svg {...rest} name="bookmark" fill={props.filled ? "currentColor" : "none"} />;
}

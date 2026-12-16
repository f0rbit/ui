import { type JSX } from "@solidjs/web";

type DemoContainerProps = {
	title: string;
	children: JSX.Element;
}

export function DemoContainer(props: DemoContainerProps) {
	return (
		<div class="demo-container not-content">
			<div class="demo-header">
				<span class="demo-title">{props.title}</span>
			</div>
			<div class="demo-preview">{props.children}</div>
		</div>
	);
}

import { Show, createSignal } from "solid-js";
import { FileDrop, type FileRejection } from "@f0rbit/ui";
import { DemoContainer } from "../shared/DemoContainer";

export function FileDropDemo() {
	const [picked, setPicked] = createSignal<string[]>([]);
	const [rejected, setRejected] = createSignal<string[]>([]);

	const onFiles = (accepted: File[], rejections: FileRejection[]) => {
		setPicked(accepted.map((f) => f.name));
		setRejected(rejections.map((r) => `${r.file.name} (${r.reason})`));
	};

	return (
		<DemoContainer title="FileDrop">
			<div class="demo-section" id="file-drop-demo">
				<h4>drop .csv here</h4>
				<FileDrop
					accept=".csv"
					maxSize={10 * 1024 * 1024}
					maxFiles={5}
					hint="or drop .csv here · up to 10 MB"
					dropHint="release to import"
					onFiles={onFiles}
				/>
				<Show when={picked().length > 0}>
					<p class="text-muted text-xs">picked: {picked().join(", ")}</p>
				</Show>
				<Show when={rejected().length > 0}>
					<p class="text-muted text-xs">rejected: {rejected().join(", ")}</p>
				</Show>
			</div>

			<div class="demo-section" id="file-drop-images-demo">
				<h4>multiple images</h4>
				<FileDrop buttonLabel="Choose images" accept="image/*" multiple onFiles={onFiles} />
			</div>

			<div class="demo-section" id="file-drop-disabled-demo">
				<h4>disabled</h4>
				<FileDrop disabled onFiles={onFiles} />
			</div>
		</DemoContainer>
	);
}

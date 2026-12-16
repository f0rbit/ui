import { createSignal } from "solid-js";
import {
	Button,
	Dropdown,
	DropdownItem,
	DropdownMenu,
	IconBookmark,
	IconMinus,
	IconMore,
	IconPlus,
	IconSearch,
	Input,
	Toolbar,
	ToolbarSeparator,
} from "@f0rbit/ui";
import { DemoContainer } from "../shared/DemoContainer";

export function ToolbarDemo() {
	const [zoom, setZoom] = createSignal(100);

	return (
		<DemoContainer title="Toolbar">
			<div class="demo-section">
				<div id="toolbar-roving-demo">
					<h4>document toolbar</h4>
					<p class="demo-hint">
						One tab stop: Tab reaches the toolbar once, arrows move between controls and skip disabled
						ones. ArrowDown opens the menu — the toolbar ignores Up/Down in horizontal mode.
					</p>
					<div class="cluster">
						<Toolbar label="Document">
							<Button
								variant="ghost"
								size="sm"
								icon
								label="zoom out"
								onClick={() => setZoom((z) => Math.max(50, z - 10))}
							>
								<IconMinus />
							</Button>
							<span class="demo-hint">{String(zoom())}%</span>
							<Button
								variant="ghost"
								size="sm"
								icon
								label="zoom in"
								onClick={() => setZoom((z) => Math.min(200, z + 10))}
							>
								<IconPlus />
							</Button>
							<ToolbarSeparator />
							<Button variant="ghost" size="sm" icon label="bookmark" pressed>
								<IconBookmark />
							</Button>
							<Button variant="ghost" size="sm" icon label="search">
								<IconSearch />
							</Button>
							<ToolbarSeparator />
							<Dropdown
								trigger={(p) => (
									<Button variant="ghost" size="sm" icon label="more actions" {...p}>
										<IconMore />
									</Button>
								)}
							>
								<DropdownMenu>
									<DropdownItem onClick={() => console.log("Export clicked")}>export</DropdownItem>
									<DropdownItem onClick={() => console.log("Share clicked")}>share</DropdownItem>
									<DropdownItem disabled>delete document</DropdownItem>
								</DropdownMenu>
							</Dropdown>
						</Toolbar>
					</div>
				</div>
			</div>

			<div class="demo-section">
				<div id="toolbar-vertical-demo">
					<h4>vertical, with a text field</h4>
					<p class="demo-hint">
						ArrowUp/ArrowDown move between the buttons; arrows typed in the field stay in the field.
					</p>
					<Toolbar label="Layers" orientation="vertical">
						<Button variant="secondary" size="sm">
							move up
						</Button>
						<Button variant="secondary" size="sm" disabled>
							move down
						</Button>
						<Button variant="secondary" size="sm">
							rename
						</Button>
						<ToolbarSeparator />
						<Input type="search" placeholder="search layers" aria-label="search layers" />
					</Toolbar>
				</div>
			</div>

			<div class="demo-section">
				<div id="toolbar-touch-demo">
					<h4>adjacent buttons keep their tap targets apart</h4>
					<p class="demo-hint">Coarse pointers: neighbours' hit areas never extend over each other's visual box.</p>
					<div class="cluster">
						<Toolbar label="Touch">
							<Button variant="secondary" size="sm">
								undo
							</Button>
							<Button variant="secondary" size="sm">
								redo
							</Button>
							<Dropdown
								trigger={(p) => (
									<Button variant="secondary" size="sm" icon label="row actions" {...p}>
										<IconMore />
									</Button>
								)}
							>
								<DropdownMenu>
									<DropdownItem onClick={() => console.log("Rename clicked")}>rename</DropdownItem>
								</DropdownMenu>
							</Dropdown>
							<Button variant="secondary" size="sm">
								done
							</Button>
						</Toolbar>
					</div>
				</div>
			</div>
		</DemoContainer>
	);
}

export default ToolbarDemo;

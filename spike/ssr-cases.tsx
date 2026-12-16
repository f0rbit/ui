/**
 * SSR smoke cases for the Phase 0 representatives (`--entry spike/entry.tsx
 * --cases spike/ssr-cases.tsx`), keyed by export name in spike/entry.tsx.
 * Copied verbatim from test/ssr-cases.tsx; imports the spike barrel, not
 * src/index. When the full library is ported these merge back into
 * test/ssr-cases.tsx (task 1.5).
 */
import type { JSX } from "@solidjs/web";
import {
	Button,
	Checkbox,
	Input,
	Modal,
	ModalBody,
	ModalFooter,
	ModalHeader,
	ModalTitle,
	Popover,
	Section,
	Select,
	Tab,
	TabList,
	TabPanel,
	Tabs,
	Textarea,
	Toolbar,
	ToolbarSeparator,
} from "./entry";

const noop = () => undefined;

export const cases: Partial<Record<string, () => JSX.Element>> = {
	Button: () => (
		<>
			<Button variant="primary">save</Button>
			<Button variant="ghost" pressed>
				unread only
			</Button>
			<Button variant="secondary" pressed={false} tone="error">
				mute
			</Button>
		</>
	),
	Checkbox: () => <Checkbox label="agree" />,
	Input: () => <Input placeholder="name" />,
	Modal: () => (
		<>
			<Modal open onClose={noop}>
				<ModalHeader>
					<ModalTitle>title</ModalTitle>
				</ModalHeader>
				<ModalBody>body</ModalBody>
				<ModalFooter>footer</ModalFooter>
			</Modal>
			<Modal open={false} placement="sheet" onClose={noop}>
				<ModalBody>sheet body</ModalBody>
			</Modal>
			<Modal open={false} placement="full" onClose={noop}>
				<ModalBody>full body</ModalBody>
			</Modal>
		</>
	),
	ModalBody: () => <ModalBody>body</ModalBody>,
	ModalFooter: () => <ModalFooter>footer</ModalFooter>,
	ModalHeader: () => <ModalHeader>header</ModalHeader>,
	ModalTitle: () => <ModalTitle>title</ModalTitle>,
	Popover: () => (
		<Popover label="details" avoidCollisions={false} trigger={(trigger) => <button {...trigger}>open</button>}>
			content
		</Popover>
	),
	Section: () => <Section title="section">body</Section>,
	Select: () => (
		<Select>
			<option>one</option>
		</Select>
	),
	Tab: () => (
		<Tabs defaultValue="a">
			<TabList>
				<Tab value="a">a</Tab>
			</TabList>
		</Tabs>
	),
	TabList: () => (
		<Tabs defaultValue="a">
			<TabList>
				<Tab value="a">a</Tab>
			</TabList>
		</Tabs>
	),
	TabPanel: () => (
		<Tabs defaultValue="a">
			<TabPanel value="a">panel</TabPanel>
		</Tabs>
	),
	Tabs: () => (
		<Tabs defaultValue="a">
			<TabList>
				<Tab value="a">a</Tab>
				<Tab value="b" href="/b">
					b
				</Tab>
			</TabList>
			<TabPanel value="a">panel</TabPanel>
		</Tabs>
	),
	Textarea: () => <Textarea />,
	Toolbar: () => (
		<Toolbar label="Format">
			<Button variant="secondary">one</Button>
			<ToolbarSeparator />
			<Button variant="secondary" disabled>
				two
			</Button>
		</Toolbar>
	),
	ToolbarSeparator: () => (
		<Toolbar label="Sep">
			<button type="button">one</button>
			<ToolbarSeparator />
		</Toolbar>
	),
};

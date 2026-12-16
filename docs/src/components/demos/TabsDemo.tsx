import { createSignal } from "solid-js";
import { Button, Tabs, TabList, Tab, TabPanel } from "@f0rbit/ui";
import { DemoContainer } from "../shared/DemoContainer";

export function TabsDemo() {
	const [activeTab, setActiveTab] = createSignal("tab1");

	return (
		<DemoContainer title="Tabs">
			<div class="demo-section">
				<h4>basic (uncontrolled)</h4>
				<Tabs defaultValue="overview">
					<TabList>
						<Tab value="overview">overview</Tab>
						<Tab value="features">features</Tab>
						<Tab value="pricing">pricing</Tab>
					</TabList>
					<TabPanel value="overview">
						<p>Welcome to the overview tab. This is the default active tab.</p>
					</TabPanel>
					<TabPanel value="features">
						<p>Here are the features: fast, lightweight, and accessible.</p>
					</TabPanel>
					<TabPanel value="pricing">
						<p>Our pricing is simple: free and open source.</p>
					</TabPanel>
				</Tabs>
			</div>

			<div class="demo-section">
				<h4>controlled</h4>
				<div class="cluster">
					<Button variant="secondary" size="sm" onClick={() => setActiveTab("tab1")}>
						go to tab 1
					</Button>
					<Button variant="secondary" size="sm" onClick={() => setActiveTab("tab2")}>
						go to tab 2
					</Button>
					<Button variant="secondary" size="sm" onClick={() => setActiveTab("tab3")}>
						go to tab 3
					</Button>
				</div>
				<Tabs value={activeTab()} onValueChange={setActiveTab}>
					<TabList>
						<Tab value="tab1">tab 1</Tab>
						<Tab value="tab2">tab 2</Tab>
						<Tab value="tab3">tab 3</Tab>
					</TabList>
					<TabPanel value="tab1">
						<p>Content for Tab 1. Use the buttons above to switch tabs externally.</p>
					</TabPanel>
					<TabPanel value="tab2">
						<p>Content for Tab 2. The active tab is controlled by state.</p>
					</TabPanel>
					<TabPanel value="tab3">
						<p>Content for Tab 3. Current value: {activeTab()}</p>
					</TabPanel>
				</Tabs>
			</div>

			<div class="demo-section" id="tabs-overflow-demo">
				<h4>overflow (20 tabs)</h4>
				<Tabs defaultValue="tab-01">
					<TabList>
						{Array.from({ length: 20 }, (_, i) => {
							const value = `tab-${String(i + 1).padStart(2, "0")}`;
							return <Tab value={value}>{value}</Tab>;
						})}
					</TabList>
					{Array.from({ length: 20 }, (_, i) => {
						const value = `tab-${String(i + 1).padStart(2, "0")}`;
						return (
							<TabPanel value={value}>
								<p>{value} content. The list scrolls horizontally; edges with hidden tabs fade.</p>
							</TabPanel>
						);
					})}
				</Tabs>
			</div>
		</DemoContainer>
	);
}

export default TabsDemo;

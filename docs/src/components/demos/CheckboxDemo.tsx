import { createSignal } from "solid-js";
import { Checkbox } from "@f0rbit/ui";
import { DemoContainer } from "../shared/DemoContainer";

export function CheckboxDemo() {
	const [checked, setChecked] = createSignal(false);
	const [items, setItems] = createSignal([true, false, true]);

	const allChecked = () => items().every(Boolean);
	const someChecked = () => items().some(Boolean) && !allChecked();

	const toggleAll = () => {
		const newValue = !allChecked();
		setItems([newValue, newValue, newValue]);
	};

	const toggleItem = (index: number) => {
		const newItems = [...items()];
		newItems[index] = !newItems[index];
		setItems(newItems);
	};

	return (
		<DemoContainer title="Checkbox">
			<div class="demo-section">
				<h4>basic checkbox</h4>
				<div class="stack stack-sm">
					<Checkbox checked={checked()} onChange={() => setChecked(!checked())} />
				</div>
			</div>

			<div class="demo-section">
				<h4>with label</h4>
				<div class="stack stack-sm">
					<Checkbox label="accept terms and conditions" />
					<Checkbox label="subscribe to newsletter" />
				</div>
			</div>

			<div class="demo-section">
				<h4>with label + description</h4>
				<div class="stack stack-sm">
					<Checkbox
						label="email notifications"
						description="Receive email updates about your account activity"
					/>
					<Checkbox
						label="marketing emails"
						description="Get news about new features and special offers"
					/>
				</div>
			</div>

			<div class="demo-section">
				<h4>indeterminate state</h4>
				<div class="stack stack-sm">
					<Checkbox
						label="select all"
						checked={allChecked()}
						indeterminate={someChecked()}
						onChange={toggleAll}
					/>
					<div style="padding-left: 1.5rem">
						<div class="stack stack-sm">
							<Checkbox
								label="item 1"
								checked={items()[0]}
								onChange={() => toggleItem(0)}
							/>
							<Checkbox
								label="item 2"
								checked={items()[1]}
								onChange={() => toggleItem(1)}
							/>
							<Checkbox
								label="item 3"
								checked={items()[2]}
								onChange={() => toggleItem(2)}
							/>
						</div>
					</div>
				</div>
			</div>

			<div class="demo-section">
				<h4>disabled state</h4>
				<div class="stack stack-sm">
					<Checkbox label="disabled unchecked" disabled />
					<Checkbox label="disabled checked" disabled checked />
				</div>
			</div>
			<div class="demo-section">
				<h4>stacked checkboxes</h4>
				<div class="stack" id="checkbox-stack-demo">
					<Checkbox label="notify me" />
					<Checkbox label="daily digest" />
				</div>
			</div>
		</DemoContainer>
	);
}

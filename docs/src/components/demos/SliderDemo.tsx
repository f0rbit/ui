import { createSignal } from "solid-js";
import { KeyValue, KeyValueRow, Slider } from "@f0rbit/ui";
import { DemoContainer } from "../shared/DemoContainer";

export function SliderDemo() {
	const [single, setSingle] = createSignal(40);
	const [range_value, setRangeValue] = createSignal<[number, number]>([20, 70]);
	const [brightness, setBrightness] = createSignal(0.6);
	const [dense, setDense] = createSignal(0.4);

	return (
		<DemoContainer title="Slider">
			<div class="demo-section" id="slider-single-demo">
				<h4>single value</h4>
				<Slider label="deploy size" min={0} max={100} value={single()} onChange={setSingle} />
			</div>

			<div class="demo-section" id="slider-range-demo">
				<h4>range with a minimum gap</h4>
				<Slider
					label="price"
					range
					min={0}
					max={100}
					minGap={10}
					value={range_value()}
					formatValue={(value) => `$${String(value)}`}
					onChange={setRangeValue}
				/>
			</div>

			<div class="demo-section">
				<h4>formatted value</h4>
				<Slider
					label="brightness"
					min={0}
					max={1}
					step={0.05}
					value={brightness()}
					formatValue={(value) => `${String(Math.round(value * 100))}%`}
					onChange={setBrightness}
				/>
			</div>

			<div class="demo-section">
				<h4>disabled</h4>
				<Slider label="locked" value={30} onChange={() => undefined} disabled />
			</div>

			<div class="demo-section" id="slider-dense-demo">
				<h4>in a KeyValue row</h4>
				<p class="demo-hint">hideLabel drops the caption; the label stays the thumb's accessible name.</p>
				<KeyValue>
					<KeyValueRow
						label="brightness"
						value={
							<Slider label="brightness" min={0} max={1} step={0.05} value={dense()} onChange={setDense} hideLabel />
						}
					/>
				</KeyValue>
			</div>
		</DemoContainer>
	);
}

export default SliderDemo;


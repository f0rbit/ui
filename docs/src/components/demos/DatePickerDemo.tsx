import { createSignal } from "solid-js";
import { Button, Calendar, DatePicker, Modal, ModalBody, type IsoDate } from "@f0rbit/ui";
import { DemoContainer } from "../shared/DemoContainer";

const TODAY = "2026-12-14" as IsoDate;

export function DatePickerDemo() {
	const [selected, setSelected] = createSignal<IsoDate | null>("2026-12-18");
	const [picked, setPicked] = createSignal<IsoDate | null>(null);
	const [modalOpen, setModalOpen] = createSignal(false);
	const [modalDate, setModalDate] = createSignal<IsoDate | null>(null);

	return (
		<DemoContainer title="Calendar & Date picker">
			<div class="demo-section">
				<div id="calendar-demo">
					<h4>calendar</h4>
					<p class="demo-hint">Only the month's own weeks — 4 to 6 rows. Today has an inset ring.</p>
					<Calendar value={selected()} onChange={setSelected} today={TODAY} />
					<p class="demo-hint">Selected: {selected() ?? "none"}</p>
				</div>
			</div>

			<div class="demo-section">
				<div id="date-picker-demo">
					<h4>date picker</h4>
					<p class="demo-hint">ISO entry validated on blur, plus an anchored calendar panel.</p>
					<DatePicker label="release date" value={picked()} onChange={setPicked} today={TODAY} />
					<p class="demo-hint">Picked: {picked() ?? "none"}</p>
				</div>
			</div>

			<div class="demo-section">
				<div id="date-picker-in-modal-demo">
					<h4>inside a modal</h4>
					<p class="demo-hint">Escape closes the panel first; the second Escape closes the modal.</p>
					<div class="cluster">
						<Button variant="secondary" onClick={() => setModalOpen(true)}>
							open modal
						</Button>
					</div>
					<Modal open={modalOpen()} onClose={() => setModalOpen(false)}>
						<ModalBody>
							<DatePicker label="release date" value={modalDate()} onChange={setModalDate} today={TODAY} />
						</ModalBody>
					</Modal>
				</div>
			</div>

			<div class="demo-section">
				<div id="date-picker-paging-demo">
					<h4>paging keeps its side</h4>
					<p class="demo-hint">
						The panel is 4 rows here and 6 rows in August 2027: paging changes its height, and the panel keeps the
						side it opened on instead of flipping under the pointer.
					</p>
					<DatePicker label="sprint end" today={TODAY} />
				</div>
			</div>

			<div class="demo-section">
				<div id="date-picker-dense-demo">
					<h4>in a table cell</h4>
					<p class="demo-hint">hideLabel drops the caption; the label stays the accessible name.</p>
					<DatePicker label="release date" today={TODAY} hideLabel />
				</div>
			</div>
		</DemoContainer>
	);
}

export default DatePickerDemo;

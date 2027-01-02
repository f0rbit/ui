import { ListRow, ListRowGroup, Avatar, Badge, Button, IconArrowBigUp, Status } from "@f0rbit/ui";
import { DemoContainer } from "../shared/DemoContainer";

export function ListRowDemo() {
	return (
		<DemoContainer title="ListRow">
			<div class="demo-section">
				<div class="stack stack-sm">
					<ListRow
						leading={<Avatar name="Ada Lovelace" size="sm" />}
						title="Ada Lovelace"
						subtitle="approved the production gate"
						href="#"
						trailing={<Badge variant="success">approved</Badge>}
					/>
					<ListRow
						title="run_7f3a"
						subtitle="waiting on you"
						onClick={() => undefined}
						selected
						trailing={<Button variant="primary" size="sm">approve</Button>}
					/>
				</div>
			</div>

			<div class="demo-section">
				<h4>title + meta</h4>
				<div id="list-row-clamp-demo" class="stack stack-sm">
					<ListRow
						leading={<Status state="pending" variant="dot" />}
						title="A genuinely long article title that will not fit on one line of a 480px column — and keeps going so the clamp shows"
						subtitle="news.ycombinator.com · 2h"
						titleLines={2}
						leadingAlign="first-line"
						trailingAlign="start"
						href="#"
						trailing={
							<>
								<Badge size="sm" shape="plain"><IconArrowBigUp size="1em" label="Points" /> 251</Badge>
								<Badge size="sm" shape="plain">86 comments</Badge>
							</>
						}
					/>
					<ListRow
						leading={<Status state="pending" variant="dot" />}
						title="Short title"
						subtitle="lobste.rs · 5h · 34 points"
						titleLines={2}
						leadingAlign="first-line"
						trailingAlign="start"
						href="#"
						trailing={
							<>
								<Badge size="sm" shape="plain"><IconArrowBigUp size="1em" label="Points" /> 34</Badge>
								<Badge size="sm" shape="plain">12 comments</Badge>
							</>
						}
					/>
					<ListRow
						leading={<Status state="inactive" variant="dot" />}
						title="Selected row: plain-title rows get the clamp too (via the new .list-row-label span)"
						subtitle="rust-lang.org · 1d"
						titleLines={2}
						leadingAlign="first-line"
						trailingAlign="start"
						selected
						onClick={() => undefined}
						trailing={<Badge size="sm" shape="plain">3</Badge>}
					/>
				</div>
			</div>

			<div class="demo-section">
				<h4>grouped rows</h4>
				<ListRowGroup>
					<div>
						<ListRow title="Row one" subtitle="each row is wrapped in a plain div" />
					</div>
					<div>
						<ListRow title="Row two" />
					</div>
					<div>
						<ListRow title="Row three: dividers only between rows" />
					</div>
				</ListRowGroup>
			</div>
		</DemoContainer>
	);
}

export default ListRowDemo;

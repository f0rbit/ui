import { createSignal } from "solid-js";
import { Pagination } from "@f0rbit/ui";
import { DemoContainer } from "../shared/DemoContainer";

export function PaginationDemo() {
	const [page, setPage] = createSignal(4);
	return (
		<DemoContainer title="Pagination">
			<div class="demo-section">
				<h4>buttons</h4>
				<Pagination page={page()} pageCount={12} onPageChange={setPage} />
			</div>

			<div class="demo-section">
				<h4>links</h4>
				<Pagination page={2} pageCount={5} hrefFor={(n) => `#page-${String(n)}`} />
			</div>
		</DemoContainer>
	);
}

export default PaginationDemo;

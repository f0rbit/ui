/**
 * U5 feedback SSR cases — copied verbatim from test/ssr-cases.tsx, adapting only
 * imports and JSX types. Toaster renders nothing on the server (EMPTY_OK); the
 * closed AlertDialog and the idle AlertDialogHost render nothing too.
 */
import type { JSX } from "@solidjs/web";
import { AlertDialog, AlertDialogHost, Banner, Clamp, CodeBlock, Toaster } from "./entry";

export const cases: Partial<Record<string, () => JSX.Element>> = {
	AlertDialog: () => <AlertDialog open={false} title="Delete item?" description="This cannot be undone." />,
	AlertDialogHost: () => <AlertDialogHost />,
	Banner: () => (
		<Banner tone="warning" title="CI never reported back">
			Check the workflow run.
		</Banner>
	),
	Clamp: () => <Clamp>long text</Clamp>,
	CodeBlock: () => <CodeBlock code="bun run gate" />,
	Toaster: () => <Toaster />,
};

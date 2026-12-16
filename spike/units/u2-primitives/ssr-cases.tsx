/**
 * U2 primitives SSR smoke cases (`--entry spike/units/u2-primitives/entry.tsx
 * --cases spike/units/u2-primitives/ssr-cases.tsx`), keyed by export name in
 * entry.tsx. Copied verbatim from test/ssr-cases.tsx; imports the unit's spike
 * barrel, not src/index. Task 1.3 merges these back into test/ssr-cases.tsx.
 */
import type { JSX } from "@solidjs/web";
import { Input } from "../../../src/components/input";
import {
	Badge,
	Card,
	CardContent,
	CardDescription,
	CardFooter,
	CardHeader,
	CardTitle,
	Chevron,
	Empty,
	FormField,
	Kbd,
	KeyValue,
	KeyValueRow,
	Meter,
	Progress,
	Skeleton,
	Spinner,
	Stat,
	Status,
	Toggle,
} from "./entry";

export const cases: Partial<Record<string, () => JSX.Element>> = {
	Badge: () => (
		<>
			<Badge variant="success">ok</Badge>
			<Badge shape="plain">12</Badge>
		</>
	),
	Card: () => <Card>body</Card>,
	CardContent: () => <CardContent>content</CardContent>,
	CardDescription: () => <CardDescription>description</CardDescription>,
	CardFooter: () => <CardFooter>footer</CardFooter>,
	CardHeader: () => <CardHeader>header</CardHeader>,
	CardTitle: () => <CardTitle>title</CardTitle>,
	Chevron: () => <Chevron />,
	Empty: () => <Empty title="nothing here" />,
	FormField: () => (
		<FormField label="name">
			<Input />
		</FormField>
	),
	Kbd: () => <Kbd>⌘K</Kbd>,
	KeyValue: () => <KeyValue items={[{ label: "status", value: "ok" }]} />,
	KeyValueRow: () => <KeyValueRow label="status" value="ok" />,
	Meter: () => <Meter value={84} min={0} max={100} low={50} high={80} optimum={80} label="score" />,
	Progress: () => <Progress value={62} max={100} label="deploy" />,
	Skeleton: () => <Skeleton />,
	Spinner: () => <Spinner />,
	Stat: () => <Stat label="runs" value="12" />,
	Status: () => (
		<>
			<Status state="active" />
			<Status state="pending" variant="dot" />
		</>
	),
	Toggle: () => <Toggle label="on" />,
};

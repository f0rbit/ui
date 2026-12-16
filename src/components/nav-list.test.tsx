import { afterEach, describe, expect, test } from "bun:test";
import { createSignal } from "solid-js";
import { cleanup, fireEvent, flush, render } from "../../test/solid";
import { NavGroup, NavItem, NavList } from "./nav-list";

afterEach(cleanup);

const press = (el: Element, key: string) => fireEvent.keyDown(el, { key });
const active = () => document.activeElement as HTMLElement;
const stopCount = (base: ParentNode) => base.querySelectorAll('[tabindex="0"]').length;
const bodyOf = (header: Element) => {
	const id = header.getAttribute("aria-controls") ?? "";
	return document.querySelector<HTMLElement>(`[id="${id}"]`);
};

const LinkAndButtonNav = (props: { value: string }) => (
	<NavList label="n" value={props.value}>
		<ul class="nav-items">
			<NavItem value="docs" href="/docs">
				Docs
			</NavItem>
			<NavItem value="api" href="/api">
				API
			</NavItem>
			<NavItem value="settings">Settings</NavItem>
		</ul>
	</NavList>
);

const RovingTree = (props: { value?: string } = {}) => (
	<NavList label="sections" {...props}>
		<ul class="nav-items">
			<NavItem value="home">Home</NavItem>
		</ul>
		<NavGroup title="Tech" collapsible>
			<NavItem value="t1">Rust blog</NavItem>
			<NavItem value="t2">Go blog</NavItem>
		</NavGroup>
		<NavGroup title="Archives" collapsible defaultOpen={false}>
			<NavItem value="a1">2024 archive</NavItem>
		</NavGroup>
	</NavList>
);

describe("NavList", () => {
	test("renders a named nav landmark", () => {
		const screen = render(() => <RovingTree />);
		expect(screen.getByRole("navigation", { name: "sections" })).toBeTruthy();
	});

	test("aria-current follows uncontrolled clicks and emits onValueChange", () => {
		const seen: string[] = [];
		const screen = render(() => (
			<NavList label="n" onValueChange={(v) => seen.push(v)}>
				<ul class="nav-items">
					<NavItem value="a">Inbox</NavItem>
					<NavItem value="b">Sent</NavItem>
				</ul>
			</NavList>
		));
		const inbox = screen.getByRole("button", { name: "Inbox" });
		const sent = screen.getByRole("button", { name: "Sent" });
		expect(inbox.hasAttribute("aria-current")).toBe(false);
		fireEvent.click(sent, { detail: 1 });
		expect(sent.getAttribute("aria-current")).toBe("true");
		expect(inbox.hasAttribute("aria-current")).toBe(false);
		expect(seen).toEqual(["b"]);
		expect(sent.getAttribute("tabindex")).toBe("0");
		expect(inbox.getAttribute("tabindex")).toBe("-1");
	});

	test("aria-current follows a controlled signal; programmatic changes never emit", () => {
		const seen: string[] = [];
		const [value, setValue] = createSignal("a");
		const screen = render(() => (
			<NavList
				label="n"
				value={value()}
				onValueChange={(v) => {
					seen.push(v);
					setValue(v);
				}}
			>
				<ul class="nav-items">
					<NavItem value="a">Inbox</NavItem>
					<NavItem value="b">Sent</NavItem>
				</ul>
			</NavList>
		));
		const inbox = screen.getByRole("button", { name: "Inbox" });
		const sent = screen.getByRole("button", { name: "Sent" });
		expect(inbox.getAttribute("aria-current")).toBe("true");
		fireEvent.click(sent, { detail: 1 });
		expect(sent.getAttribute("aria-current")).toBe("true");
		expect(inbox.hasAttribute("aria-current")).toBe(false);
		expect(seen).toEqual(["b"]);
		setValue("a");
		flush();
		expect(inbox.getAttribute("aria-current")).toBe("true");
		expect(sent.hasAttribute("aria-current")).toBe(false);
		expect(seen).toEqual(["b"]);
	});

	test("a controlled NavList with no onValueChange ignores clicks", () => {
		const screen = render(() => (
			<NavList label="n" value="a">
				<ul class="nav-items">
					<NavItem value="a">Inbox</NavItem>
					<NavItem value="b">Sent</NavItem>
				</ul>
			</NavList>
		));
		fireEvent.click(screen.getByRole("button", { name: "Sent" }), { detail: 1 });
		expect(screen.getByRole("button", { name: "Inbox" }).getAttribute("aria-current")).toBe("true");
		expect(screen.getByRole("button", { name: "Sent" }).hasAttribute("aria-current")).toBe(false);
		expect(screen.getByRole("button", { name: "Inbox" }).getAttribute("tabindex")).toBe("0");
	});

	test("links carry aria-current=page, buttons aria-current=true", () => {
		const linkScreen = render(() => <LinkAndButtonNav value="docs" />);
		expect(linkScreen.getByRole("link", { name: "Docs" }).getAttribute("aria-current")).toBe("page");
		expect(linkScreen.getByRole("link", { name: "API" }).hasAttribute("aria-current")).toBe(false);
		expect(linkScreen.getByRole("button", { name: "Settings" }).hasAttribute("aria-current")).toBe(false);
		cleanup();

		const buttonScreen = render(() => <LinkAndButtonNav value="settings" />);
		expect(buttonScreen.getByRole("button", { name: "Settings" }).getAttribute("aria-current")).toBe("true");
		expect(buttonScreen.getByRole("link", { name: "Docs" }).hasAttribute("aria-current")).toBe(false);
	});

	test("collapsible headers toggle aria-expanded and hide the body, which stays rendered", () => {
		const screen = render(() => (
			<NavList label="n">
				<NavGroup title="Tech" collapsible>
					<NavItem value="t1">Rust blog</NavItem>
				</NavGroup>
				<NavGroup title="Feeds">
					<NavItem value="f1" href="/f1">
						Hacker News
					</NavItem>
				</NavGroup>
			</NavList>
		));
		const header = screen.getByRole("button", { name: /Tech/ });
		expect(header.getAttribute("aria-expanded")).toBe("true");
		const body = bodyOf(header);
		expect(body?.hidden).toBe(false);
		expect(body?.textContent).toContain("Rust blog");
		fireEvent.click(header, { detail: 1 });
		expect(header.getAttribute("aria-expanded")).toBe("false");
		expect(body?.hidden).toBe(true);
		expect(body?.textContent).toContain("Rust blog");
		fireEvent.click(header, { detail: 1 });
		expect(header.getAttribute("aria-expanded")).toBe("true");

		// Static group: no button, body labelled by the span's id (it has no aria-controls).
		expect(screen.queryByRole("button", { name: /Feeds/ })).toBeNull();
		const feedsLabel = screen.getByText("Feeds");
		const feedsBody = document.querySelector<HTMLElement>(`[aria-labelledby="${feedsLabel.id}"]`);
		expect(feedsBody?.getAttribute("aria-labelledby")).toBe(feedsLabel.id);
		expect(feedsBody?.textContent).toContain("Hacker News");
	});

	test("ArrowDown/Up visit headers and items, skip collapsed items, clamp; exactly one tab stop", () => {
		const screen = render(() => <RovingTree />);
		const home = screen.getByRole("button", { name: "Home" });
		const tech = screen.getByRole("button", { name: /Tech/ });
		const rust = screen.getByRole("button", { name: "Rust blog" });
		const go = screen.getByRole("button", { name: "Go blog" });
		const archives = screen.getByRole("button", { name: /Archives/ });

		expect(home.getAttribute("tabindex")).toBe("0");
		expect(tech.getAttribute("tabindex")).toBe("-1");
		expect(stopCount(screen.baseElement)).toBe(1);

		press(home, "ArrowDown");
		expect(active()).toBe(tech);
		expect(stopCount(screen.baseElement)).toBe(1);
		press(tech, "ArrowDown");
		expect(active()).toBe(rust);
		press(rust, "ArrowDown");
		expect(active()).toBe(go);
		press(go, "ArrowDown");
		expect(active()).toBe(archives);
		press(archives, "ArrowDown");
		expect(active()).toBe(archives);
		expect(stopCount(screen.baseElement)).toBe(1);

		press(archives, "ArrowUp");
		expect(active()).toBe(go);
		press(go, "ArrowUp");
		expect(active()).toBe(rust);
		press(rust, "ArrowUp");
		expect(active()).toBe(tech);
		press(tech, "ArrowUp");
		expect(active()).toBe(home);
		press(home, "ArrowUp");
		expect(active()).toBe(home);
		expect(home.getAttribute("tabindex")).toBe("0");
		expect(stopCount(screen.baseElement)).toBe(1);

		press(home, "End");
		expect(active()).toBe(archives);
		press(archives, "Home");
		expect(active()).toBe(home);
	});

	test("ArrowLeft collapses and ArrowRight expands the focused header; the wrong direction is a no-op", () => {
		const screen = render(() => <RovingTree />);
		const tech = screen.getByRole("button", { name: /Tech/ });
		const body = bodyOf(tech);
		tech.focus();
		expect(tech.getAttribute("tabindex")).toBe("0");

		press(tech, "ArrowLeft");
		expect(tech.getAttribute("aria-expanded")).toBe("false");
		expect(body?.hidden).toBe(true);
		press(tech, "ArrowLeft");
		expect(tech.getAttribute("aria-expanded")).toBe("false");

		press(tech, "ArrowRight");
		expect(tech.getAttribute("aria-expanded")).toBe("true");
		expect(body?.hidden).toBe(false);
		press(tech, "ArrowRight");
		expect(tech.getAttribute("aria-expanded")).toBe("true");
	});

	test("ArrowDown from a header skips the collapsed group's items", () => {
		const screen = render(() => <RovingTree />);
		const home = screen.getByRole("button", { name: "Home" });
		const tech = screen.getByRole("button", { name: /Tech/ });
		const archives = screen.getByRole("button", { name: /Archives/ });
		fireEvent.click(tech, { detail: 1 });
		expect(bodyOf(tech)?.hidden).toBe(true);
		press(home, "ArrowDown");
		expect(active()).toBe(tech);
		press(tech, "ArrowDown");
		expect(active()).toBe(archives);
		expect(stopCount(screen.baseElement)).toBe(1);
	});

	test("count renders as a plain Badge in the trailing slot", () => {
		const screen = render(() => (
			<NavList label="n">
				<ul class="nav-items">
					<NavItem value="inbox" count={12}>
						Inbox
					</NavItem>
					<NavItem value="starred" count="99+">
						Starred
					</NavItem>
				</ul>
			</NavList>
		));
		const badge = screen.getByRole("button", { name: /Inbox/ }).querySelector(".badge.badge-plain");
		expect(badge?.textContent).toBe("12");
		expect(screen.getByRole("button", { name: /Starred/ }).querySelector(".badge.badge-plain")?.textContent).toBe(
			"99+",
		);
	});

	test("a current value inside a collapsed group keeps the group collapsed and stops on the first visible item", () => {
		const screen = render(() => (
			<NavList label="n" value="deep">
				<ul class="nav-items">
					<NavItem value="first">First</NavItem>
				</ul>
				<NavGroup title="Projects" collapsible defaultOpen={false}>
					<NavItem value="deep">Deep</NavItem>
				</NavGroup>
			</NavList>
		));
		const first = screen.getByRole("button", { name: "First" });
		// getByRole cannot see Deep: testing-library excludes hidden elements, and its group is collapsed.
		const deep = screen.baseElement.querySelector<HTMLElement>('[data-nav-item="deep"]');
		const header = screen.getByRole("button", { name: /Projects/ });
		expect(first.getAttribute("tabindex")).toBe("0");
		expect(deep?.getAttribute("tabindex")).toBe("-1");
		expect(stopCount(screen.baseElement)).toBe(1);
		expect(header.getAttribute("aria-expanded")).toBe("false");
		expect(bodyOf(header)?.hidden).toBe(true);
	});
});

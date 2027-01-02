// The rail's list in a page of a real browser: whatever changes it, the lines start from where they were.
import assert from "node:assert/strict";
import { it } from "node:test";
import { componentPage } from "@earendil-works/pi-roam/v1/testing/component";
import { waitFor } from "@testing-library/dom";
import { useRef, useState } from "react";
import { flushSync } from "react-dom";
import { useListMotion } from "../list-motion.ts";

type Lists = {
	readonly group: readonly string[];
	readonly project: readonly string[];
	readonly after?: string;
	readonly folded?: boolean;
};
let show: (lists: Lists) => void = () => {};

const Row = ({ id }: { readonly id: string }) => (
	<li data-coding-item={id}>
		<div style={{ blockSize: 30 }}>{id}</div>
	</li>
);

function Rail({ first }: { readonly first: Lists }) {
	const list = useRef<HTMLDivElement>(null);
	const [{ group, project, after, folded }, setLists] = useState(first);
	// At once, or a frame could begin with the new list in the page and its lines not yet looked at.
	show = (lists) => flushSync(() => setLists(lists));
	useListMotion(list);
	return (
		<div id="scroller" style={{ blockSize: 300, overflowY: "auto" }}>
			<style>{"ul, li { margin: 0; padding: 0; list-style: none }"}</style>
			<div ref={list}>
				{group.length === 0 ? null : (
					<section>
						<div id="label" style={{ blockSize: 20 }}>
							Group
						</div>
						{folded ? null : (
							<ul>
								{group.map((id) => (
									<Row id={id} key={id} />
								))}
							</ul>
						)}
					</section>
				)}
				<ul>
					<li data-coding-item="project">
						<div style={{ blockSize: 30, position: "sticky", insetBlockStart: 0 }}>Project</div>
						<div>
							<ul>
								{project.map((id) => (
									<Row id={id} key={id} />
								))}
							</ul>
						</div>
					</li>
					{after === undefined ? null : <Row id={after} />}
				</ul>
			</div>
		</div>
	);
}

const line = (id: string) => document.querySelector<HTMLElement>(`[data-coding-item="${id}"] > div`)!;
const top = (id: string) => line(id).getBoundingClientRect().top;
const moving = (id: string) => line(id).getAnimations().length > 0;
const frame = () => new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));

/** Draws `first` and waits until the list counts as filled. */
async function rail(first: Lists) {
	const page = await componentPage({});
	page.render(<Rail first={first} />);
	await waitFor(() => assert.ok(line("project")));
	await new Promise((resolve) => setTimeout(resolve, 2000));
}

/** Changes the list and stops every line at the start of its way. */
async function change(lists: Lists) {
	show(lists);
	await frame();
	await frame();
	for (const animation of document.getAnimations()) {
		animation.pause();
		animation.currentTime = 0;
	}
}

const near = (a: number, b: number) => assert.ok(Math.abs(a - b) <= 1, `${a} is not ${b}`);

it("starts every line where it was as a group goes, and each only once", async () => {
	await rail({ group: ["a"], project: ["b", "c"] });
	const before = { project: top("project"), a: top("a"), b: top("b"), c: top("c") };
	await change({ group: [], project: ["a", "b", "c"] });
	near(top("project"), before.project);
	near(top("b"), before.b);
	near(top("c"), before.c);
	// It left the group for the project, as another element.
	near(top("a"), before.a);
	for (const animation of document.getAnimations()) animation.finish();
	await waitFor(() => assert.ok(!moving("c")));
	near(top("c"), line("c").parentElement!.getBoundingClientRect().top);
	assert.ok(top("c") < before.c);
});

it("shifts the lines as a group comes, and fades in what is new", async () => {
	await rail({ group: [], project: ["b"] });
	const before = top("b");
	await change({ group: ["n"], project: ["b"] });
	near(top("b"), before);
	assert.equal(getComputedStyle(line("n")).opacity, "0");
});

it("goes on from where a line is when the list changes again on the way", async () => {
	await rail({ group: ["a"], project: ["b"] });
	show({ group: [], project: ["b"] });
	await frame();
	await frame();
	for (const animation of document.getAnimations()) {
		animation.pause();
		animation.currentTime = 60;
	}
	const before = top("b");
	await change({ group: [], project: ["n", "b"] });
	near(top("b"), before);
});

it("leaves a project's line alone while it sticks to the top", async () => {
	const many = Array.from({ length: 30 }, (_, at) => `s${at}`);
	await rail({ group: ["a"], project: many });
	document.querySelector("#scroller")!.scrollTop = 300;
	await frame();
	await frame();
	const before = top("project");
	await change({ group: [], project: many });
	near(top("project"), before);
	assert.equal(moving("project"), false);
});

it("starts from the right place when a shorter list scrolls by itself", async () => {
	const many = Array.from({ length: 10 }, (_, at) => `s${at}`);
	await rail({ group: ["a", "b"], project: many });
	const scroller = document.querySelector("#scroller")!;
	scroller.scrollTop = scroller.scrollHeight;
	await frame();
	await frame();
	const before = top("s9");
	// Something else asks for the layout first, so the scroll event comes before the lines are looked at.
	const early = new MutationObserver(() => scroller.scrollHeight);
	early.observe(scroller, { childList: true, subtree: true });
	await change({ group: [], project: many });
	early.disconnect();
	near(top("s9"), before);
});

const ghosts = () => [...document.querySelectorAll<HTMLElement>("#scroller [inert]")];

it("takes the rows of a folding project in under the line below it", async () => {
	await rail({ group: [], project: ["a", "b"], after: "next" });
	const before = { a: top("a"), b: top("b"), next: top("next") };
	await change({ group: [], project: [], after: "next" });
	near(top("next"), before.next);
	near(top("a"), before.a);
	near(top("b"), before.b);
	assert.ok(line("a").closest("[inert]"));
	for (const animation of document.getAnimations()) animation.currentTime = 90;
	// Every row is cut off right where the next line is by now.
	for (const id of ["a", "b"]) {
		const inset = Number.parseFloat(getComputedStyle(line(id)).clipPath.split(" ")[2] ?? "0");
		near(line(id).getBoundingClientRect().bottom - inset, top("next"));
	}
	for (const animation of document.getAnimations()) animation.finish();
	await waitFor(() => assert.deepEqual(ghosts(), []));
});

it("takes rows in where they were when the list also scrolls", async () => {
	const many = Array.from({ length: 10 }, (_, at) => `s${at}`);
	await rail({ group: many, project: ["a", "b"], after: "next" });
	const scroller = document.querySelector("#scroller")!;
	scroller.scrollTop = scroller.scrollHeight;
	await frame();
	await frame();
	const before = { s9: top("s9"), a: top("a"), b: top("b"), next: top("next") };
	await change({ group: many, project: [], after: "next" });
	near(top("s9"), before.s9);
	near(top("a"), before.a);
	near(top("b"), before.b);
	near(top("next"), before.next);
});

it("brings rows back that had not left yet, each once", async () => {
	await rail({ group: [], project: ["a", "b"], after: "next" });
	show({ group: [], project: [], after: "next" });
	await frame();
	await frame();
	for (const animation of document.getAnimations()) {
		animation.pause();
		animation.currentTime = 60;
	}
	const before = top("next");
	const opacity = Number(getComputedStyle(line("a")).opacity);
	await change({ group: [], project: ["a", "b"], after: "next" });
	near(top("next"), before);
	const shown = [...document.querySelectorAll<HTMLElement>('[data-coding-item="a"] > div')].filter(
		(each) => getComputedStyle(each).visibility === "visible",
	);
	assert.equal(shown.length, 1);
	assert.ok(Math.abs(Number(getComputedStyle(shown[0]!).opacity) - opacity) < 0.05);
	for (const animation of document.getAnimations()) animation.finish();
	await waitFor(() => assert.deepEqual(ghosts(), []));
});

it("shows a session that changes places only once", async () => {
	await rail({ group: ["a", "x"], project: ["b"] });
	await change({ group: [], project: ["a", "b"] });
	const shown = [...document.querySelectorAll<HTMLElement>('[data-coding-item="a"] > div')].filter(
		(each) => getComputedStyle(each).visibility === "visible",
	);
	assert.equal(shown.length, 1);
	// The project slides up over the label, which is cut off there.
	for (const animation of document.getAnimations()) animation.currentTime = 60;
	const label = document.querySelector<HTMLElement>("#label")!;
	const inset = Number.parseFloat(getComputedStyle(label).clipPath.split(" ")[2] ?? "0");
	near(label.getBoundingClientRect().bottom - inset, top("project"));
	assert.ok(line("x").closest("[inert]"));
});

it("keeps the label of a group that folds and opens", async () => {
	const lists = { group: ["a"], project: ["b"] };
	// Folded from the start it holds no row, so it counts as one line until it opens.
	await rail({ ...lists, folded: true });
	const label = document.querySelector<HTMLElement>("#label")!;
	const still = () => {
		assert.equal(getComputedStyle(label).visibility, "visible");
		assert.equal(getComputedStyle(label).opacity, "1");
		assert.equal(label.getAnimations().length + label.parentElement!.getAnimations().length, 0);
	};
	for (const folded of [false, true, false, true]) {
		const before = top("b");
		await change({ ...lists, folded });
		near(top("b"), before);
		still();
		for (const animation of document.getAnimations()) animation.finish();
		await waitFor(() => assert.deepEqual(ghosts(), []));
		still();
	}
});

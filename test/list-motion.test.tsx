// The rail's list in a page of a real browser: whatever changes it, the lines start from where they were.
import assert from "node:assert/strict";
import { it } from "node:test";
import { componentPage } from "@earendil-works/pi-roam/v1/testing/component";
import { waitFor } from "@testing-library/dom";
import { useRef, useState } from "react";
import { useListMotion } from "../list-motion.ts";
import { TreeMotion } from "../tree-motion.ts";

type Lists = { readonly group: readonly string[]; readonly project: readonly string[] };
let show: (lists: Lists) => void = () => {};

const Row = ({ id }: { readonly id: string }) => (
	<li data-coding-item={id}>
		<div style={{ blockSize: 30 }}>{id}</div>
	</li>
);

function Rail({ first }: { readonly first: Lists }) {
	const list = useRef<HTMLDivElement>(null);
	const [{ group, project }, setLists] = useState(first);
	show = setLists;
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
						<ul>
							{group.map((id) => (
								<Row id={id} key={id} />
							))}
						</ul>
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
	await new Promise((resolve) => setTimeout(resolve, 1200));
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
	await change({ group: [], project: many });
	near(top("s9"), before);
});

function Tree() {
	const list = useRef<HTMLUListElement>(null);
	const [open, setOpen] = useState(false);
	useListMotion(list);
	return (
		<ul data-coding-browse="" ref={list}>
			<li>
				<button aria-expanded={open} data-coding-fold="" onClick={() => setOpen(!open)} type="button">
					Folder
				</button>
				{open ? (
					<div
						ref={(node) => {
							node?.style.setProperty("--rail-depth", "1");
						}}
					>
						Session
					</div>
				) : null}
			</li>
			<li data-coding-item="next">
				<div>Next</div>
			</li>
		</ul>
	);
}

it("leaves a branch the person folds to tree-motion.ts", async () => {
	const page = await componentPage({});
	page.render(
		<>
			<TreeMotion />
			<Tree />
		</>,
	);
	const fold = await page.screen.findByRole("button", { name: "Folder" });
	await new Promise((resolve) => setTimeout(resolve, 1200));
	await page.user.click(fold);
	await waitFor(() => assert.ok(line("next").parentElement!.getAnimations().length > 0));
	assert.equal(moving("next"), false);
});

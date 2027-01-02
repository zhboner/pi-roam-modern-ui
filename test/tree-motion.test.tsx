import assert from "node:assert/strict";
import { it } from "node:test";
import { componentPage } from "@earendil-works/pi-roam/v1/testing/component";
import { waitFor } from "@testing-library/dom";
import { useState } from "react";
import { TreeMotion } from "../tree-motion.ts";

function Branch() {
	const [open, setOpen] = useState(false);
	return (
		<ul data-coding-browse="">
			<li>
				<button data-coding-fold="test" aria-expanded={open} onClick={() => setOpen(!open)} type="button">
					Project
				</button>
				{open && (
					<div
						ref={(node) => {
							node?.style.setProperty("--rail-depth", "1");
						}}
					>
						Session
					</div>
				)}
			</li>
			<li data-next="">Another project</li>
		</ul>
	);
}

it("reveals a project, moves the next row and cleans up an interrupted exit", async () => {
	const page = await componentPage({});
	page.render(
		<>
			<TreeMotion />
			<Branch />
		</>,
	);
	const button = await page.screen.findByRole("button", { name: "Project" });
	const next = document.querySelector("[data-next]")!;
	await page.user.click(button);
	await waitFor(() => assert.ok(next.getAnimations().length));
	assert.ok(page.screen.getByText("Session").getAnimations().length);
	button.click();
	await waitFor(() => assert.ok(document.querySelector("[data-island-tree-leaving]")?.hasAttribute("inert")));
	button.click();
	await waitFor(() => {
		assert.equal(button.getAttribute("aria-expanded"), "true");
		assert.equal(document.querySelector("[data-island-tree-leaving]"), null);
		assert.equal(page.screen.getAllByText("Session").length, 1);
	});
});

it("reveals a single file when it replaces an equally tall loading row", async () => {
	const page = await componentPage({});
	page.render(
		<>
			<TreeMotion />
			<div data-files-rows="">
				<div role="tree">
					<div role="treeitem" aria-level={1} aria-expanded="false" tabIndex={0}>
						Directory
					</div>
				</div>
			</div>
		</>,
	);
	const folder = await page.screen.findByRole("treeitem");
	const loading = document.createElement("div");
	loading.style.height = "30px";
	loading.setAttribute("aria-level", "2");
	loading.setAttribute("data-files-loading", "");
	folder.addEventListener("keydown", () => {
		folder.setAttribute("aria-expanded", "true");
		folder.after(loading);
	});
	folder.focus();
	await page.user.keyboard("{ArrowRight}");
	await new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
	assert.equal(loading.getAnimations().length, 0);
	const file = loading.cloneNode(false) as HTMLElement;
	file.removeAttribute("data-files-loading");
	loading.replaceWith(file);
	await waitFor(() => assert.ok(folder.parentElement!.getAnimations().length));
});

import assert from "node:assert/strict";
import { it } from "node:test";
import { componentPage } from "@earendil-works/pi-roam/v1/testing/component";
import { waitFor } from "@testing-library/dom";
import { TreeMotion } from "../tree-motion.ts";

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
	// TreeMotion listens from its effect on, which React may run after the first paint.
	await new Promise((resolve) => setTimeout(resolve, 100));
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

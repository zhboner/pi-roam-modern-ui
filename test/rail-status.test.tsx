import assert from "node:assert/strict";
import { it } from "node:test";
import { componentPage } from "@earendil-works/pi-roam/v1/testing/component";
import "../island.module.css";

it("hides the project's mark but keeps the nested session's status visible with Needs attention", async () => {
	const page = await componentPage({});
	page.render(
		<nav data-island-attention="">
			<div data-coding-item-of="place">
				<div>
					<span data-coding-status="">Project mark</span>
				</div>
				<div>
					<div data-coding-item-of="session">
						<div>
							<span data-coding-status="">Working</span>
						</div>
					</div>
				</div>
			</div>
		</nav>,
	);
	assert.equal((await page.screen.findByText("Project mark")).checkVisibility(), false);
	assert.equal(page.screen.getByText("Working").checkVisibility(), true);
});

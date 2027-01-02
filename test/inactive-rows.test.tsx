// The Inactive group's long list in a page of a real browser, inside the dock that measures and copies it: few rows are
// in the page, yet it scrolls, tabs and says its length as if all were. Needs Chrome or Chromium. Run with
// `node --import @earendil-works/pi-roam/v1/testing/register --test --test-force-exit "test/*.test.tsx"`.
import assert from "node:assert/strict";
import { it } from "node:test";
import type { SelectionRow, WorkspaceId } from "@earendil-works/pi-roam/v1";
import { componentPage } from "@earendil-works/pi-roam/v1/testing/component";
import { waitFor } from "@testing-library/dom";
import { useState } from "react";
import { createPortal } from "react-dom";
import { InactiveRows } from "../inactive-rows.tsx";
import { RailDock } from "../rail-dock.tsx";

type Row = SelectionRow<WorkspaceId>;

const rowsOf = (count: number) =>
	Array.from({ length: count }, (_, at) => ({ row: `s${at}`, name: `Row ${at}` }) as Row);

const STYLE = `
	ul { margin: 0; padding: 0; gap: 0 !important; }
	[data-coding-item] { block-size: 34px; }
	[data-coding-item] + [data-coding-item] { margin-block-start: 1px; }
	[data-more] { block-size: 30px; overflow: hidden; }`;

function Name({ row }: { readonly row: Row }) {
	const [menu, setMenu] = useState(false);
	return (
		<>
			<button onClick={() => setMenu(true)} type="button">
				{row.name}
			</button>
			{menu ? createPortal(<input aria-label={`Menu of ${row.name}`} />, document.body) : null}
		</>
	);
}

const draw = (row: Row) => <Name row={row} />;

function Group({ count }: { readonly count: number }) {
	const [open, setOpen] = useState(false);
	const [rows] = useState(() => rowsOf(count));
	return (
		<>
			<style>{STYLE}</style>
			<RailDock inactiveOpen={open}>
				<div data-island-inactive="">
					<button aria-expanded={open} data-island-inactive-fold="" onClick={() => setOpen(!open)} type="button">
						Inactive
					</button>
					{open ? (
						<InactiveRows
							label="Inactive"
							more={
								<li data-more="">
									<button type="button">More</button>
								</li>
							}
							rows={rows}
						>
							{draw}
						</InactiveRows>
					) : null}
				</div>
			</RailDock>
		</>
	);
}

const list = () => document.querySelector<HTMLElement>("[data-island-inactive-rows]:not([data-island-leaving])")!;
const items = () => [...list().querySelectorAll<HTMLElement>("[data-coding-item]")];
const item = (at: number) => list().querySelector<HTMLElement>(`[data-coding-item="s${at}"]`);

/** Whether every px of the list in sight is a row or the More line. */
function filled(): boolean {
	const { top, bottom, left } = list().getBoundingClientRect();
	for (let y = top + 1; y < bottom; y += 17) {
		const at = document.elementFromPoint(left + 5, y);
		// The px between two rows belongs to the list.
		if (at?.closest("li[aria-hidden]")) return false;
	}
	return true;
}

// While the rows slide in their transformed list extends the scrollable area and its targets move.
async function settled() {
	await new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
	const dock = document.querySelector("[data-island-rail-dock]")!;
	await waitFor(() => assert.equal(dock.getAnimations({ subtree: true }).length, 0));
}

it("draws few of many rows, is as high as all of them, and fills what is scrolled to", async () => {
	const page = await componentPage({});
	page.render(<Group count={200} />);
	await page.user.click(await page.screen.findByRole("button", { name: "Inactive" }));
	await settled();
	assert.ok(items().length < 30, `${items().length} rows`);
	assert.equal(list().scrollHeight, 200 * 34 + 199 + 30);
	assert.ok(Math.abs(Number.parseFloat(getComputedStyle(list()).maxHeight) - innerHeight * 0.45) < 1);
	for (const top of [900, 3500, 6000, 1e6, 2000, 0]) {
		list().scrollTop = top;
		await waitFor(() => assert.ok(filled(), `filled at ${top}`));
		assert.equal(list().scrollHeight, 200 * 34 + 199 + 30, `as high at ${top}`);
		assert.ok(items().length < 50, `${items().length} rows at ${top}`);
	}
	assert.equal(item(199)?.getAttribute("aria-posinset"), "200");
	assert.equal(item(199)?.getAttribute("aria-setsize"), "201");
	// Folded while scrolled, the group leaves neither the list nor its shrinking copy behind.
	list().scrollTop = 3500;
	await waitFor(() => assert.ok(filled() && item(100)));
	await page.user.click(page.screen.getByRole("button", { name: "Inactive" }));
	await waitFor(() => assert.equal(document.querySelector("[data-island-inactive-rows]"), null));
});

it("goes through every row with Tab, and back", async () => {
	const page = await componentPage({});
	page.render(<Group count={60} />);
	const fold = await page.screen.findByRole("button", { name: "Inactive" });
	await page.user.click(fold);
	for (let at = 0; at < 60; at++) {
		await page.user.keyboard("{Tab}");
		assert.equal(document.activeElement?.textContent, `Row ${at}`);
	}
	await page.user.keyboard("{Tab}");
	assert.equal(document.activeElement?.textContent, "More");
	for (let at = 59; at >= 0; at--) {
		await page.user.keyboard("{Shift>}{Tab}{/Shift}");
		assert.equal(document.activeElement?.textContent, `Row ${at}`);
	}
});

it("keeps a row whose menu has the focus while the list scrolls on", async () => {
	const page = await componentPage({});
	page.render(<Group count={200} />);
	await page.user.click(await page.screen.findByRole("button", { name: "Inactive" }));
	await settled();
	await page.user.click(page.screen.getByRole("button", { name: "Row 4" }));
	const menu = await page.screen.findByRole("textbox", { name: "Menu of Row 4" });
	menu.focus();
	list().scrollTop = 5000;
	await waitFor(() => assert.ok(item(145) && !item(8)));
	assert.ok(item(4));
	assert.equal(document.activeElement, menu);
});

it("draws every row of a short list", async () => {
	const page = await componentPage({});
	page.render(<Group count={6} />);
	await page.user.click(await page.screen.findByRole("button", { name: "Inactive" }));
	await settled();
	assert.equal(items().length, 6);
	assert.equal(list().querySelector("li[aria-hidden]"), null);
});

it("can reverse a fold near the bottom without leaving a copy or a clipped list", async () => {
	const page = await componentPage({});
	page.render(<Group count={200} />);
	const fold = await page.screen.findByRole("button", { name: "Inactive" });
	await page.user.click(fold);
	await settled();
	list().scrollTop = list().scrollHeight;
	await waitFor(() => assert.ok(item(198) && filled()));
	await page.user.click(fold);
	// Activate with the keyboard while the header is moving.
	await page.user.keyboard("{Enter}");
	await settled();
	const dock = fold.closest("[data-island-rail-dock]")!;
	await waitFor(() => {
		assert.equal(fold.getAttribute("aria-expanded"), "true");
		assert.equal(dock.getAnimations({ subtree: true }).length, 0);
		assert.equal(dock.querySelector("[data-island-leaving]"), null);
		assert.equal(list().style.overflow, "");
		assert.ok(filled());
	});
});

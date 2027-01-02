// The note after Clear in a page of a real browser: it stays through its exit, then goes, and Undo reaches the group.
import assert from "node:assert/strict";
import { it } from "node:test";
import type { WorkspaceId } from "@earendil-works/pi-roam/v1";
import { componentPage } from "@earendil-works/pi-roam/v1/testing/component";
import { waitFor } from "@testing-library/dom";
import { useState } from "react";
import { type Attention, AttentionNotice } from "../attention-rows.tsx";

const BATCH = new Map([["s" as WorkspaceId, { answered: 1, failed: 0, asked: 0 }]]);

function Note() {
	const [batch, setBatch] = useState<Attention["batch"]>(BATCH);
	const end = () => setBatch(undefined);
	return <AttentionNotice attention={{ batch, undo: end, commit: end } as Attention} />;
}

it("slides out after Undo and then leaves the page", async () => {
	const page = await componentPage({});
	page.render(<Note />);
	const note = () => document.querySelector<HTMLElement>("[data-island-cleared]");
	await page.user.click(await page.screen.findByRole("button", { name: "Undo" }));
	assert.equal(note()?.inert, true);
	await waitFor(() => assert.equal(note(), null));
});

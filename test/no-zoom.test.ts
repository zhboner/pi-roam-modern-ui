// The head script that keeps an iPhone from zooming in on a tapped field.
import assert from "node:assert/strict";
import { it } from "node:test";
import { runInNewContext } from "node:vm";
import { NO_ZOOM_HEAD_SCRIPT } from "../no-zoom.ts";

/** The page's viewport after the script ran on an iPhone (`ios`) or elsewhere. */
function viewportAfter(ios: boolean): string {
	const viewport = { content: "width=device-width, initial-scale=1" };
	const page = { CSS: { supports: () => ios }, document: { querySelector: () => viewport } };
	runInNewContext(NO_ZOOM_HEAD_SCRIPT, page);
	runInNewContext(NO_ZOOM_HEAD_SCRIPT, page);
	return viewport.content;
}

it("limits the zoom on iOS, once, and nowhere else", () => {
	assert.equal(viewportAfter(true), "width=device-width, initial-scale=1, maximum-scale=1");
	assert.equal(viewportAfter(false), "width=device-width, initial-scale=1");
});

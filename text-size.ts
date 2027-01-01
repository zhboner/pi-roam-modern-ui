// The size of the conversation's text. Its headings and code follow it (island.module.css).

import { int } from "@earendil-works/pi-roam/v1";
import { islandPlugin } from "./plugin.ts";

export const TEXT_SIZE_MIN = 10;
export const TEXT_SIZE_MAX = 20;

/** The person's size for messages and answers, in pixels at the browser's normal text size. */
export const TextSize = islandPlugin.preference("text-size", {
	version: 1,
	schema: int({ min: TEXT_SIZE_MIN, max: TEXT_SIZE_MAX }),
	default: 15,
});

/** Where this browser keeps the size it last showed, for the next page's first paint. */
export const REMEMBERED_TEXT_SIZE = islandPlugin.id("remembered-text-size");

/** Runs in the page's head before the first paint, so the conversation does not change size as the page loads. */
export const TEXT_SIZE_HEAD_SCRIPT = `(() => {
	try {
		const size = JSON.parse(localStorage.getItem(${JSON.stringify(REMEMBERED_TEXT_SIZE)}));
		if (typeof size === "number") document.documentElement.style.setProperty("--island-text-size", size);
	} catch {}
})();`;

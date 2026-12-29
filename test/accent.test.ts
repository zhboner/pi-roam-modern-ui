// The accent's look for any hue, and the head script that paints the remembered one before the first paint.
import assert from "node:assert/strict";
import { it } from "node:test";
import { runInNewContext } from "node:vm";
import { ACCENT_HEAD_SCRIPT, accentLook, REMEMBERED_ACCENT } from "../accent.ts";

it("blends the chroma of the presets on either side, also across 0 degrees", () => {
	// Rose (350, 0.124) and coral (28, 0.117) are 38 degrees apart, so 9 is halfway.
	assert.deepEqual(accentLook(9), { hue: 9, chroma: 0.1205, bright: false });
	assert.equal(accentLook(350).chroma, 0.124);
	assert.equal(accentLook(359).chroma, 0.1223);
});

/** What the head script leaves on the page's root for what the browser remembers. */
function painted(remembered: string | null) {
	const style: Record<string, unknown> = {};
	const flags: Record<string, boolean> = {};
	const dataset: Record<string, string> = {};
	runInNewContext(ACCENT_HEAD_SCRIPT, {
		localStorage: { getItem: (key: string) => (key === REMEMBERED_ACCENT ? remembered : null) },
		document: {
			documentElement: {
				dataset,
				style: { setProperty: (name: string, value: unknown) => Object.assign(style, { [name]: value }) },
				toggleAttribute: (name: string, on: boolean) => Object.assign(flags, { [name]: on }),
			},
		},
	});
	return { style, flags, dataset };
}

it("paints the remembered accent, a yellow with dark text and a palette by its name", () => {
	const lemon = painted(JSON.stringify(accentLook(98)));
	assert.deepEqual(lemon.style, { "--island-hue": 98, "--island-chroma": 0.11 });
	assert.equal(lemon.flags["data-island-bright"], true);
	assert.deepEqual(lemon.dataset, {});
	assert.deepEqual(painted(JSON.stringify(accentLook("wheat"))).dataset, { islandPalette: "wheat" });
});

it("leaves the page alone when nothing readable is remembered", () => {
	for (const remembered of [null, "{", "null", '{"hue":"red"}']) assert.deepEqual(painted(remembered).style, {});
});

// The accent: one hue the person picks. Everything the theme tints follows from it (theme.module.css).

import { int, oneOf, type Static, union } from "@earendil-works/pi-roam/v1";
import { islandPlugin } from "./plugin.ts";

const AccentSchema = union([int({ min: 0, max: 359 }), oneOf("clay", "mint", "wheat")]);

/** The person's accent: a hue in degrees of oklch, or a palette (palettes.module.css). The default is Clay. */
export const Accent = islandPlugin.preference("accent", { version: 1, schema: AccentSchema, default: "clay" });

export type AccentChoice = Static<typeof AccentSchema>;

/** The hues offered as swatches, each with the chroma that suits it: greens and cyans turn neon sooner than violets. */
export const PRESETS = [
	{ name: "coral", hue: 28, chroma: 0.117 },
	{ name: "honey", hue: 62, chroma: 0.104 },
	{ name: "lemon", hue: 98, chroma: 0.11 },
	{ name: "grass", hue: 148, chroma: 0.11 },
	{ name: "teal", hue: 195, chroma: 0.078 },
	{ name: "ocean", hue: 245, chroma: 0.11 },
	{ name: "indigo", hue: 285, chroma: 0.13 },
	{ name: "rose", hue: 350, chroma: 0.124 },
] as const;

/** What the theme needs of a hue. `bright` hues (yellows) need a lighter fill with dark text on it in the light theme. */
export type AccentLook = {
	readonly hue: number;
	readonly chroma: number;
	readonly bright: boolean;
	readonly palette?: PaletteName;
};

/** The palettes, each with the hue of its accent: where the slider stands while the palette shows. */
export const PALETTES = [
	{ name: "clay", hue: 38, chroma: 0.13 },
	{ name: "mint", hue: 167, chroma: 0.075 },
	{ name: "wheat", hue: 142, chroma: 0.17 },
] as const;

export type PaletteName = (typeof PALETTES)[number]["name"];

/** The look of `accent`. A hue's chroma lies between those of the presets on either side of it. */
export function accentLook(accent: AccentChoice): AccentLook {
	if (typeof accent !== "number") {
		const { name, hue, chroma } = PALETTES.find((palette) => palette.name === accent)!;
		return { hue, chroma, bright: false, palette: name };
	}
	const hue = accent;
	const after = PRESETS.findIndex((preset) => preset.hue > hue);
	const next = PRESETS[after === -1 ? 0 : after]!;
	const last = PRESETS.at(after === -1 ? -1 : after - 1)!;
	const turn = (from: number, to: number) => (to - from + 360) % 360;
	const share = turn(last.hue, hue) / turn(last.hue, next.hue);
	const chroma = Math.round((last.chroma + (next.chroma - last.chroma) * share) * 10000) / 10000;
	return { hue, chroma, bright: hue > 50 && hue < 130 };
}

/** Where this browser keeps the look it last showed, for the next page's first paint. */
export const REMEMBERED_ACCENT = islandPlugin.id("remembered-accent");

/**
 * Runs in the page's head before the first paint, so a page never flashes in another accent. The stored look is a hint:
 * without a readable one the page shows the default until the preference answers.
 */
export const ACCENT_HEAD_SCRIPT = `(() => {
	let look;
	try {
		look = JSON.parse(localStorage.getItem(${JSON.stringify(REMEMBERED_ACCENT)}));
	} catch {}
	if (typeof look?.hue !== "number" || typeof look.chroma !== "number") look = ${JSON.stringify(accentLook(Accent.default))};
	const root = document.documentElement;
	root.style.setProperty("--island-hue", look.hue);
	root.style.setProperty("--island-chroma", look.chroma);
	root.toggleAttribute("data-island-bright", look.bright === true);
	if (typeof look.palette === "string") root.dataset.islandPalette = look.palette;
})();`;

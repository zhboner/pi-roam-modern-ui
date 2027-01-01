// What the check of other people's plugins finds in their source, and what it leaves alone.
import assert from "node:assert/strict";
import { it } from "node:test";
import { accept, beyond, blocks, scan, staleRules } from "../scripts/plugin-styles.ts";

const known = new Set(["--semantic-color-text-primary"]);
const found = (file: string, text: string, mapped: string[] = []) =>
	scan({ file, text }, known, new Set(mapped)).map(({ kind, line, text }) => `${line} ${kind} ${text}`);

it("tells a token Roam lacks by what shows instead", () => {
	const css = `.a {
	color: var(--semantic-color-text-primary);
	color: var(--semantic-color-lost);
	color: var(--semantic-color-lost, red);
	color: var(--semantic-color-mapped);
}`;
	assert.deepEqual(found("a.css", css, ["--semantic-color-mapped"]), [
		"3 token --semantic-color-lost (the declaration is dropped)",
		"4 token --semantic-color-lost (its fallback shows)",
		"5 token --semantic-color-mapped (the theme maps it)",
	]);
	// biome-ignore lint/suspicious/noTemplateCurlyInString: the source of a plugin that puts a name together
	assert.deepEqual(found("a.tsx", "const size = `var(--semantic-dimension-size-${name})`;"), []);
});

it("finds colours and sizes written out, but not hairlines, pills, fallbacks and comments", () => {
	const css = `.a {
	/* color: #123456; */
	color: #123456;
	border-radius: 10px;
	font-size: 0.7rem;
}
.b {
	color: var(--semantic-color-text-primary, #123456);
	border-radius: 999px;
	font-size: 0.9em;
	mask-image: linear-gradient(#000, transparent);
}`;
	assert.deepEqual(found("a.css", css), [
		"3 color color: #123456",
		"4 radius border-radius: 10px",
		"5 font-size font-size: 0.7rem",
	]);
	assert.deepEqual(found("a.tsx", "<p style={{ fontSize: 12, borderRadius: 6, color: '#fff' }} />"), [
		"1 font-size fontSize: 12",
		"1 radius borderRadius: 6",
		"1 color color: #fff",
	]);
});

it("finds controls drawn by hand, but not Elanor's or a file chooser", () => {
	const tsx = `<Button />
<input ref={chooser} type="file" />
<button type="button">Go</button>`;
	assert.deepEqual(found("a.tsx", tsx), ["3 control <button>"]);
});

it("finds the rules of a block whose class or attribute its plugin no longer has", () => {
	const css = `:root {
	/* ---- acme.board: its cards ---- */
	[class*="_board_card"][data-open] { color: red; }
	[class*="_board_gone"] { color: red; }
	[class*="_board_card_"] { color: red; }
	[data-acme-gone] { color: red; }
	[class*="button-module_root"] { color: red; }
	/* ---- acme.other ---- */
	[class*="_other_row"] { color: red; }
}`;
	const [board] = blocks(css);
	assert.ok(board);
	const sources = [{ file: "board.module.css", text: ".card { color: red; }" }];
	assert.deepEqual(
		staleRules(board, "rules.css", sources, ".button-module_root__x[data-open]").map(
			({ line, text }) => `${line} ${text}`,
		),
		['4 [class*="_board_gone"]', '5 [class*="_board_card_"]', "6 [data-acme-gone]"],
	);
});

it("shows only what was not accepted, also when lines moved", () => {
	const at = (line: number) => ({ kind: "control", file: "a.tsx", line, text: "<button>" }) as const;
	const accepted = accept([at(3), at(9)]);
	assert.deepEqual(beyond([at(5), at(11)], accepted), []);
	assert.deepEqual(beyond([at(5), at(11), at(20)], accepted), [at(20)]);
});

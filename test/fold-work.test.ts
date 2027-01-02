// Which rows fold away once the agent has answered.
import assert from "node:assert/strict";
import { it } from "node:test";
import { type RowFacts, workBefore } from "../fold-work.ts";

/** Rows from the top down: a key, with `!` after a final answer's and `~` after a note's. */
function rows(...keys: string[]): RowFacts[] {
	return keys.map((key) => ({
		key: key.replace(/[!~]$/, ""),
		answer: key.endsWith("!") ? "final" : key.endsWith("~") ? "note" : undefined,
	}));
}

/** What folds under an answer that stands below `above`. */
function folded(above: RowFacts[], next?: string): string[] {
	return workBefore(above.toReversed(), next === undefined ? undefined : rows(next)[0]).map((row) => row.key);
}

it("folds the notes and runs of the answer's own turn", () => {
	const above = rows("edge", "e:1", "act:e:1", "a:1!", "e:2", "act:e:2", "a:2~", "act:a:2");
	assert.deepEqual(folded(above), ["act:e:2", "a:2", "act:a:2"]);
});

it("leaves results, cards, markers and messages in sight", () => {
	const above = rows("e:1", "act:e:1", "r:x", "c:y", "cmp:c:y", "a:2~", "e:3", "act:e:3");
	assert.deepEqual(folded(above), ["act:e:1", "a:2", "act:e:3"]);
});

it("folds thoughts and calls that are rows of their own", () => {
	assert.deepEqual(folded(rows("e:1", "th:2", "s:x")), ["th:2", "s:x"]);
});

it("leaves a single line as it is", () => {
	assert.deepEqual(folded(rows("e:1", "act:e:1")), []);
});

it("leaves the work of a stopped or failed run in sight", () => {
	const above = rows("e:1", "act:e:1", "a:2~", "act:a:2");
	assert.deepEqual(folded(above, "stop:3"), []);
	assert.deepEqual(folded(above, "fail:3"), []);
	assert.deepEqual(folded(above, "rf:3"), []);
	assert.deepEqual(folded([...above, ...rows("stop:3", "e:4", "act:e:4", "a:5~")]), ["act:e:4", "a:5"]);
});

it("does not reach past rows that are not loaded", () => {
	assert.deepEqual(folded(rows("act:x", "a:1~", "gap:1", "act:gap:1", "a:2~")), ["act:gap:1", "a:2"]);
});

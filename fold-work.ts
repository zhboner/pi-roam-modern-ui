// Which rows of a conversation fold away once the agent has answered: its notes, its thinking and its runs of tool calls.
// Messages, pictures, files, cards, markers and errors stay in sight. Roam's row keys say what a row is
// (the transcript plugin's rows.ts), and Roam does not promise to keep them.

import { bool } from "@earendil-works/pi-roam/v1";
import { islandPlugin } from "./plugin.ts";

/** Whether a turn's work folds away once its answer is there. */
export const FoldWork = islandPlugin.preference("fold-work", { version: 1, schema: bool(), default: true });

/** A row as the page has it: its key, and for an answer's text whether calls follow it (`note`) or not (`final`). */
export type RowFacts = { readonly key: string; readonly answer: string | undefined };

/** A run's line, a thought, a call. */
const WORK = /^(act|th|s):/;
/** A stopped or failed run. */
const BROKEN = /^(stop|fail|rf):/;
/** Where the rows before are not loaded. */
const UNKNOWN = /^(edge$|gap:)/;

/**
 * The rows that fold under an answer, the earliest first. `before` are the rows above it, the nearest first, and `next`
 * the row below it. None when the run broke off at the answer, or when a single line would only fold into another one.
 */
export function workBefore<Row extends RowFacts>(before: Iterable<Row>, next: RowFacts | undefined): readonly Row[] {
	if (next !== undefined && BROKEN.test(next.key)) return [];
	const work: Row[] = [];
	for (const row of before) {
		if (row.answer === "final" || BROKEN.test(row.key) || UNKNOWN.test(row.key)) break;
		// A message sent while the agent worked does not end the turn.
		if (row.answer === "note" || WORK.test(row.key)) work.push(row);
	}
	return work.length < 2 ? [] : work.reverse();
}

// Which rows of a long list are in the page (inactive-rows.tsx), and how much room the others leave. Rows are counted
// from 0 and all have one height.

/** A list's measures in px: a row's height, and the space between two rows. */
export type RowSize = { readonly height: number; readonly gap: number };

/** The rows from `first` up to, not including, `end`. */
export type RowRange = { readonly first: number; readonly end: number };

/** A range's ends fall on a multiple of this, so that a scroll changes it only every few rows. */
const STEP = 4;

/** The rows that `room` px show at `top`, with at least `beyond` more on either side. The range may end past the list. */
export function rangeAt(top: number, room: number, { height, gap }: RowSize, beyond: number): RowRange {
	const pitch = height + gap;
	return {
		first: Math.max(0, Math.floor((Math.floor(top / pitch) - beyond) / STEP) * STEP),
		end: Math.ceil((Math.ceil((top + room) / pitch) + beyond) / STEP) * STEP,
	};
}

/**
 * The rows in the page, in order: those of `range`; the first and the last, where the keyboard enters the list; and the
 * `held` one (-1: none) with its neighbours, so that Tab goes on from it in both directions.
 */
export function rowsIn(count: number, { first, end }: RowRange, held: number): readonly number[] {
	const rows = new Set([0, 1, count - 1]);
	for (let row = first; row < Math.min(end, count); row++) rows.add(row);
	if (held >= 0) for (const row of [held - 1, held, held + 1]) rows.add(row);
	return [...rows].filter((row) => row >= 0 && row < count).sort((a, b) => a - b);
}

/** The height that stands for `count` rows left out between two others. */
export function roomOf(count: number, { height, gap }: RowSize): number {
	return count * (height + gap) + gap;
}

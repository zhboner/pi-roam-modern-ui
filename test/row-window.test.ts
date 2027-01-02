// Which rows of a long Inactive group are in the page, and the room the others leave.
import assert from "node:assert/strict";
import { it } from "node:test";
import { rangeAt, roomOf, rowsIn } from "../row-window.ts";

const SIZE = { height: 34, gap: 1 };

it("covers what is in sight and the rows beyond it", () => {
	assert.deepEqual(rangeAt(0, 350, SIZE, 0), { first: 0, end: 12 });
	assert.deepEqual(rangeAt(3500, 350, SIZE, 8), { first: 92, end: 120 });
	for (let top = 0; top < 1000; top += 7) {
		const { first, end } = rangeAt(top, 350, SIZE, 8);
		assert.ok(first * 35 <= Math.max(0, top - 8 * 35) && end * 35 >= top + 350 + 8 * 35, `at ${top}`);
	}
});

it("keeps the ends of the list, and the held row with its neighbours", () => {
	assert.deepEqual(rowsIn(100, { first: 40, end: 44 }, -1), [0, 1, 40, 41, 42, 43, 99]);
	assert.deepEqual(rowsIn(100, { first: 0, end: 4 }, 50), [0, 1, 2, 3, 49, 50, 51, 99]);
	assert.deepEqual(rowsIn(100, { first: 0, end: 4 }, 99), [0, 1, 2, 3, 98, 99]);
});

it("has every row of a short list, and none of an empty one", () => {
	assert.deepEqual(rowsIn(3, { first: 0, end: 12 }, -1), [0, 1, 2]);
	assert.deepEqual(rowsIn(1, { first: 8, end: 12 }, 0), [0]);
	assert.deepEqual(rowsIn(0, { first: 0, end: 12 }, -1), []);
});

it("leaves the list as high as with every row", () => {
	const rows = rowsIn(150, rangeAt(2000, 324, SIZE, 8), 120);
	let height = 0;
	let before = -1;
	for (const row of rows) {
		const left = row - before - 1;
		height += left > 0 ? roomOf(left, SIZE) : before >= 0 ? SIZE.gap : 0;
		height += SIZE.height;
		before = row;
	}
	assert.equal(height, 150 * 34 + 149);
});

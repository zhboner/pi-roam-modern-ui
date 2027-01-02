// Which sessions the rail's Needs attention group lists, and in which order.
import assert from "node:assert/strict";
import { it } from "node:test";
import { epochOf, type WorkspaceId } from "@earendil-works/pi-roam/v1";
import { ReadAt } from "@earendil-works/pi-roam/v1/sessions";
import { allSeen, type Item, itemsOf, needOf } from "../attention.ts";
import { AsksCleared, FailureSeen } from "../attention-marks.ts";
import type { SessionFacts } from "../inactive.ts";

type Row = SessionFacts & { readonly row: WorkspaceId };

/** A read session, last active at 10. */
function session(row: string, facts: Partial<SessionFacts> = {}): Row {
	return { row: row as WorkspaceId, touchedAt: epochOf(10), attention: "none", summary: null, marks: {}, ...facts };
}

const unread = (row: string, answeredAt = 10) => session(row, { summary: { answeredAt }, marks: { [ReadAt.name]: 1 } });
const failed = (row: string, at = 10) => session(row, { attention: "failed", touchedAt: epochOf(at) });

function list(rows: readonly Row[], more: Partial<Parameters<typeof itemsOf<Row>>[1]> = {}): Item<Row>[] {
	return itemsOf(rows, { asks: () => [], seen: new Map(), open: undefined, kept: undefined, ...more });
}
const names = (items: readonly Item<Row>[]) => items.map(({ row }) => row.row);
const asking = (asks: Record<string, number[]>) => (row: WorkspaceId) => asks[row] ?? [];

it("lists requests first, then failures, then unread answers", () => {
	const rows = [
		unread("read later", 3),
		unread("read first", 5),
		failed("failed early", 4),
		failed("failed late", 6),
		session("asked late", { attention: "working" }),
		unread("asked early"),
		session("working", { attention: "working" }),
		session("idle"),
	];
	const asks = asking({ "asked late": [9], "asked early": [8, 2] });
	assert.deepEqual(names(list(rows, { asks })), [
		"asked early",
		"asked late",
		"failed late",
		"failed early",
		"read first",
		"read later",
	]);
});

it("lets go of a failure once seen, and of a request once cleared, until the next one", () => {
	const seen = (at: number) => session("s", { attention: "failed", marks: { [FailureSeen.name]: at } });
	assert.equal(needOf(seen(10), []), undefined);
	assert.equal(needOf(seen(9), [])?.reason, "failed");
	const cleared = session("s", { marks: { [AsksCleared.name]: 5 } });
	assert.equal(needOf(cleared, [3, 5]), undefined);
	assert.deepEqual(needOf(cleared, [3, 7]), { reason: "asked", at: 7 });
});

it("is empty after Clear, and lists what happens next", () => {
	const rows = [unread("u"), failed("f"), unread("a")];
	const asks = asking({ a: [4] });
	const seen = new Map(rows.map((row) => [row.row, allSeen(row, asks(row.row))]));
	assert.deepEqual(names(list(rows, { asks, seen })), []);
	const next = [unread("u", 11), failed("f", 11), unread("a")];
	assert.deepEqual(names(list(next, { asks: asking({ a: [4, 11] }), seen })), ["a", "f", "u"]);
});

it("keeps the line of a session opened from the group until the person goes on", () => {
	const open = "u" as WorkspaceId;
	const [kept] = list([unread("u")]);
	const read = [session("u"), failed("f")];
	assert.deepEqual(names(list(read, { open, kept })), ["f", "u"]);
	assert.equal(list(read, { open, kept })[1]?.now, undefined);
	assert.deepEqual(names(list(read, { kept: undefined })), ["f"]);
});

it("leaves the open session out unless it asks, and lets it go once answered", () => {
	const open = "u" as WorkspaceId;
	assert.deepEqual(names(list([unread("u")], { open })), []);
	const asks = asking({ u: [4] });
	const [kept] = list([unread("u")], { open, asks });
	assert.equal(kept?.need.reason, "asked");
	assert.deepEqual(names(list([session("u")], { open, kept })), []);
});

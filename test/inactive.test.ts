// Which sessions the rail moves to its Inactive group.
import assert from "node:assert/strict";
import { it } from "node:test";
import { epochOf, NO_TIME } from "@earendil-works/pi-roam/v1";
import { ReadAt } from "@earendil-works/pi-roam/v1/sessions";
import { isInactive, type SessionFacts } from "../inactive.ts";

const HOUR = 60 * 60 * 1000;
const NOW = 1_800_000_000_000;

/** A read session last active `hours` ago. */
function session(hours: number, facts: Partial<SessionFacts> = {}): SessionFacts {
	return { touchedAt: epochOf(NOW - hours * HOUR), attention: "none", summary: null, marks: {}, ...facts };
}

it("takes a session for inactive after a day", () => {
	assert.equal(isInactive(session(23), NOW), false);
	assert.equal(isInactive(session(25), NOW), true);
	assert.equal(isInactive(session(0, { touchedAt: NO_TIME }), NOW), false);
});

it("keeps an old session that is unread, working, failed or pinned", () => {
	const unread = { summary: { answeredAt: 2 }, marks: { [ReadAt.name]: 1 } };
	assert.equal(isInactive(session(99, unread), NOW), false);
	assert.equal(isInactive(session(99, { attention: "working" }), NOW), false);
	assert.equal(isInactive(session(99, { attention: "failed" }), NOW), false);
	assert.equal(isInactive(session(99, { marks: { "pi.coding.pinned": true } }), NOW), false);
});

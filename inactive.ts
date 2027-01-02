// Which sessions count as inactive: nothing happened in them for a day, and nothing in them waits for the person. The
// rail's tree leaves them out and the group at its foot lists them (rail-view.tsx), by this one rule.

import { type EpochMs, NO_TIME } from "@earendil-works/pi-roam/v1";
import { markOf, type RowStatus } from "@earendil-works/pi-roam/v1/web/sessions";

const DAY = 24 * 60 * 60 * 1000;

/** Roam's mark on a pinned session. Its token is the coding plugin's own, so this is its name. */
const PINNED = "pi.coding.pinned";

/** What the rule reads of a session: a row of a Selection, or a level's child the reader is present in. */
export type SessionFacts = RowStatus & { readonly touchedAt: EpochMs };

/** Whether `session` is inactive at `now`. An unread, working, failed or pinned session never is. */
export function isInactive(session: SessionFacts, now: number): boolean {
	return (
		session.touchedAt !== NO_TIME &&
		session.touchedAt < now - DAY &&
		session.marks[PINNED] !== true &&
		markOf(session) === "idle"
	);
}

// The lists behind the rail's Inactive group (rail-view.tsx) and its Needs attention group (attention-rows.tsx), which the
// server serves and the page reads.

import { anyOf, attention, unread } from "@earendil-works/pi-roam/v1";
import { ReadAt, SessionSummary, SessionWorkspace } from "@earendil-works/pi-roam/v1/sessions";
import { islandPlugin } from "./plugin.ts";

/**
 * Every session below a place, in folded projects too, the newest activity first. A Selection can't ask for what is
 * older than a time, so the page leaves the newer ones out.
 */
export const RailSessions = islandPlugin.selection("rail-sessions", {
	kinds: [SessionWorkspace],
	depth: "below",
	sort: [{ by: "touchedAt", dir: "desc" }],
});

/** Every session below a place that failed or has an answer the person hasn't read, whatever its age. */
export const AttentionSessions = islandPlugin.selection("attention-sessions", {
	kinds: [SessionWorkspace],
	depth: "below",
	where: anyOf(attention("failed"), unread(ReadAt, SessionSummary.field("answeredAt"))),
	sort: [{ by: "touchedAt", dir: "desc" }],
});

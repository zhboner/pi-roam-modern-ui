// The list behind the rail's Inactive group (rail-view.tsx), which the server serves and the page reads.

import { SessionWorkspace } from "@earendil-works/pi-roam/v1/sessions";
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

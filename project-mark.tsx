// A folded project's mark in the rail: the unread mark of a session, where one of its own is unread. Roam draws none,
// so an answer in a folded project would go unseen. An open project shows its sessions' own marks, and
// island.module.css hides this one.

import { SessionWorkspace } from "@earendil-works/pi-roam/v1/sessions";
import { useWorkspace } from "@earendil-works/pi-roam/v1/web";
import type { RailRow } from "@earendil-works/pi-roam/v1/web/coding";
import { markOf, SessionMark } from "@earendil-works/pi-roam/v1/web/sessions";

/** The coding app's own mark on a pinned session. Those show under Pinned, not in their project. */
const PINNED = "pi.coding.pinned";

export function ProjectMark({ row }: { readonly row: RailRow }) {
	const present = row.kind === "workspace" && row.presence.kind === "present";
	const project = useWorkspace(present ? row.workspace : undefined, ["children"]);
	const rows = project.kind === "ready" ? project.held.data.children.rows : [];
	const unread = rows.some(
		({ kind, presence }) =>
			kind === SessionWorkspace.name &&
			presence.kind === "present" &&
			presence.marks[PINNED] !== true &&
			markOf(presence) === "unread",
	);
	return unread ? <SessionMark reason={undefined} status="unread" /> : null;
}

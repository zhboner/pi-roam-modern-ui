// Which sessions need the person, why, and in which order (attention-rows.tsx lists them at the top of the rail).

import type { WorkspaceId } from "@earendil-works/pi-roam/v1";
import { markOf } from "@earendil-works/pi-roam/v1/web/sessions";
import { AsksCleared, FailureSeen } from "./attention-marks.ts";
import type { SessionFacts } from "./inactive.ts";

/** Why a session needs the person, the most urgent first. */
const REASONS = ["asked", "failed", "unread"] as const;
export type Reason = (typeof REASONS)[number];

/** `at`: since when. */
export type Need = { readonly reason: Reason; readonly at: number };

/** How far the person is with a session: the newest answer, failure and request they are done with. */
export type Seen = { readonly answered: number; readonly failed: number; readonly asked: number };

const NOTHING: Seen = { answered: 0, failed: 0, asked: 0 };

const numberOf = (value: unknown): number => (typeof value === "number" ? value : 0);

/**
 * What `session` needs, if anything. `asks` says when each request in it that waits for the person was raised, `seen`
 * what they are done with beyond their marks.
 */
export function needOf(session: SessionFacts, asks: readonly number[], seen: Seen = NOTHING): Need | undefined {
	const cleared = Math.max(numberOf(session.marks[AsksCleared.name]), seen.asked);
	const waiting = asks.filter((at) => at > cleared);
	if (waiting.length > 0) return { reason: "asked", at: Math.min(...waiting) };
	const status = markOf(session);
	if (status === "failed") {
		const known = Math.max(numberOf(session.marks[FailureSeen.name]), seen.failed);
		return session.touchedAt > known ? { reason: "failed", at: session.touchedAt } : undefined;
	}
	const answered = numberOf(session.summary?.answeredAt);
	return status === "unread" && answered > seen.answered ? { reason: "unread", at: answered } : undefined;
}

/** `session` as someone done with all of it has seen it. */
export function allSeen(session: SessionFacts, asks: readonly number[]): Seen {
	return {
		answered: numberOf(session.summary?.answeredAt),
		failed: session.attention === "failed" ? session.touchedAt : 0,
		asked: Math.max(0, ...asks),
	};
}

/** The more urgent first. The longest waiting request leads, the newest failure and the newest answer. */
export function byUrgency(a: Need, b: Need): number {
	if (a.reason !== b.reason) return REASONS.indexOf(a.reason) - REASONS.indexOf(b.reason);
	return a.reason === "asked" ? a.at - b.at : b.at - a.at;
}

/** A line of the group. `now` is what its session needs at the moment: nothing once the person has opened it. */
export type Item<Row> = { readonly row: Row; readonly need: Need; readonly now: Need | undefined };

/** The line of the session that is open, as it was when the person opened it. */
export type Kept<Row> = Item<Row> | undefined;

/**
 * The group's lines. The session that is open is read as it changes, so only a request brings it in. Opened from the
 * group it keeps its line (`kept`) until the person goes on, or the list would move under the pointer.
 */
export function itemsOf<Row extends SessionFacts & { readonly row: WorkspaceId }>(
	rows: Iterable<Row>,
	{
		asks,
		seen,
		open,
		kept,
	}: {
		readonly asks: (row: WorkspaceId) => readonly number[];
		readonly seen: ReadonlyMap<WorkspaceId, Seen>;
		readonly open: WorkspaceId | undefined;
		readonly kept: Kept<Row>;
	},
): Item<Row>[] {
	const items: Item<Row>[] = [];
	for (const row of rows) {
		const now = needOf(row, asks(row.row), seen.get(row.row));
		const line = kept?.row.row === row.row ? kept.need : undefined;
		const need = row.row !== open || now?.reason === "asked" ? now : line?.reason === "asked" ? undefined : line;
		if (need !== undefined) items.push({ row, need, now });
	}
	return items.sort((a, b) => byUrgency(a.need, b.need));
}

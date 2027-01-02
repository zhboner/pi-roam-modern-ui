// The requests that wait for the person, from their Inbox: how many there are, for the Inbox button's dot, and when
// each was raised by the session that asks, for the rail's Needs attention group. Read once for both.

import { RequestInbox, type RequestView, type SessionId } from "@earendil-works/pi-roam/v1";
import { PageConnection, useAction, useHeld, useMe, useRegistry } from "@earendil-works/pi-roam/v1/web";
import { createContext, useEffect, useState } from "react";

export type Asks = {
	readonly count: number;
	readonly bySession: ReadonlyMap<SessionId, readonly number[]>;
};

const NONE: Asks = { count: 0, bySession: new Map() };

/** What the rail read, for its parts. */
export const AsksRead = createContext<Asks>(NONE);

const REVISION = ["revision"] as const;

/** The Inbox's most rows in a read, and how many reads at most. */
const PAGE = 100;
const PAGES = 5;

/** What waits for the person. The last read stays while the next is on its way. */
export function useAsks(): Asks {
	const person = useMe()?.kind === "person";
	const hold = useHeld(RequestInbox, person ? {} : undefined, REVISION);
	const held = hold.kind === "ready" ? hold.held : undefined;
	const revision = held?.data.revision;
	const connection = useRegistry(PageConnection);
	const connected = connection === undefined || connection === "connected";
	const { overlap } = useAction(held);
	const [asks, setAsks] = useState(NONE);
	useEffect(() => {
		if (held === undefined || revision === undefined || !connected) return;
		let current = true;
		void overlap(async (ctx) => {
			const views: RequestView[] = [];
			let after: RequestView["request"] | undefined;
			for (let page = 0; page < PAGES; page++) {
				const read = await held.plain.actionablePage(
					{ limit: PAGE, ...(after === undefined ? {} : { after }) },
					ctx,
				);
				views.push(...read.rows);
				after = read.next;
				if (after === undefined) break;
			}
			return asksOf(views);
		}).then((reply) => {
			if (current && reply.kind === "done") setAsks(reply.value);
		});
		return () => {
			current = false;
		};
	}, [held, revision, connected, overlap]);
	return person ? asks : NONE;
}

function asksOf(views: readonly RequestView[]): Asks {
	const bySession = new Map<SessionId, number[]>();
	for (const { conversation, raisedAt } of views) {
		// Asked outside any session: the Inbox alone shows it.
		if (conversation === undefined) continue;
		const raised = bySession.get(conversation.session);
		if (raised === undefined) bySession.set(conversation.session, [raisedAt]);
		else raised.push(raisedAt);
	}
	return { count: views.length, bySession };
}

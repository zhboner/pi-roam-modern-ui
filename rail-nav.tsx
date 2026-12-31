// Inbox icon button placed in the coding rail's header row, right between "+ New" and Search.

import { type Context, formatNumber, RequestInbox } from "@earendil-works/pi-roam/v1";
import { CodingApp, messages as codingMessages } from "@earendil-works/pi-roam/v1/coding";
import {
	homePath,
	InboxIcon,
	useAction,
	useHeld,
	useLinkHref,
	useMe,
	useMessages,
	usePageView,
} from "@earendil-works/pi-roam/v1/web";
import { useEffect, useState } from "react";
import styles from "./rail-nav.module.css";

const INBOX = "~inbox";
const REVISION = ["revision"] as const;

function useWaitingCount(person: boolean): number {
	const hold = useHeld(RequestInbox, person ? {} : undefined, REVISION);
	const held = hold.kind === "ready" ? hold.held : undefined;
	const revision = held?.data.revision;
	const { overlap } = useAction(held);
	const [count, setCount] = useState(0);
	// biome-ignore lint/correctness/useExhaustiveDependencies: `revision` triggers a recount when inbox items change.
	useEffect(() => {
		if (held === undefined) return;
		let active = true;
		void overlap((ctx: Context) => held.plain.count({}, ctx)).then((reply) => {
			if (active && reply.kind === "done") setCount(reply.value);
		});
		return () => {
			active = false;
		};
	}, [held, revision, overlap]);
	return person ? count : 0;
}

export function RailInboxButton() {
	const { t } = useMessages(codingMessages);
	const href = useLinkHref();
	const page = usePageView();
	const person = useMe()?.kind === "person";
	const waiting = useWaitingCount(person);

	if (!person) return null;

	const isCurrent = page.kind === "app" && page.app.id === CodingApp && page.piece[0] === INBOX;
	const label = waiting === 0 ? t("inbox") : t("inboxCount", formatNumber(waiting), waiting === 1);

	return (
		<a
			aria-current={isCurrent ? "page" : undefined}
			aria-label={label}
			className={styles.inboxBtn}
			data-island-rail-inbox=""
			href={href(homePath([INBOX], CodingApp))}
			title={label}
		>
			<InboxIcon />
			{waiting > 0 ? <span aria-hidden="true" className={styles.dot} data-island-waiting={waiting} /> : null}
		</a>
	);
}

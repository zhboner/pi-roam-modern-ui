// Inbox icon button placed in the coding rail's header row, right between "+ New" and Search.

import { formatNumber } from "@earendil-works/pi-roam/v1";
import { CodingApp, messages as codingMessages } from "@earendil-works/pi-roam/v1/coding";
import { homePath, InboxIcon, useLinkHref, useMe, useMessages, usePageView } from "@earendil-works/pi-roam/v1/web";
import { useContext } from "react";
import { AsksRead } from "./asks.ts";
import styles from "./rail-nav.module.css";

const INBOX = "~inbox";
export function RailInboxButton() {
	const { t } = useMessages(codingMessages);
	const href = useLinkHref();
	const page = usePageView();
	const person = useMe()?.kind === "person";
	const waiting = useContext(AsksRead).count;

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

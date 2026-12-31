// Compact navigation rows directly below "+ New" in the coding rail: Inbox (with waiting badge), Pi Settings, and the
// person's profile/preferences entry (moved out of the top-right title bar).

import { type Context, formatNumber, PI_WORKSPACE, RequestInbox } from "@earendil-works/pi-roam/v1";
import { CodingApp, messages as codingMessages } from "@earendil-works/pi-roam/v1/coding";
import {
	homePath,
	InboxIcon,
	PersonIcon,
	SettingsIcon,
	useAction,
	useHeld,
	useLinkHref,
	useMe,
	useMessages,
	usePageView,
	useWorkspace,
} from "@earendil-works/pi-roam/v1/web";
import { messages as chromeMessages, MeModalRoute } from "@earendil-works/pi-roam/v1/web/chrome";
import { useModalRouteHref, useRoute } from "@earendil-works/pi-roam/v1/web/kit";
import { useEffect, useState } from "react";
import { messages } from "./messages.ts";
import styles from "./rail-nav.module.css";

const INBOX = "~inbox";
const SETTINGS = "~settings";
const INFO = ["info"] as const;
const REVISION = ["revision"] as const;

function useGlobalPlace(): "inbox" | "settings" | undefined {
	const page = usePageView();
	const route = useRoute();
	if (page.kind === "app" && page.app.id === CodingApp && page.piece[0] === INBOX) return "inbox";
	if (page.kind === "app" && page.app.id === CodingApp && page.piece[0] === SETTINGS) return "settings";
	return route.kind === "target" && route.face.kind === "settings" ? "settings" : undefined;
}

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

export function RailNav() {
	const { t } = useMessages(messages);
	const { t: coding } = useMessages(codingMessages);
	const { t: chrome } = useMessages(chromeMessages);
	const href = useLinkHref();
	const modalHref = useModalRouteHref();
	const now = useGlobalPlace();
	const pi = useWorkspace(PI_WORKSPACE, INFO);
	const info = pi.kind === "ready" ? pi.held.data.info : undefined;
	const me = useMe();
	const person = me?.kind === "person";
	const waiting = useWaitingCount(person);

	if (!person && info?.present !== true) return null;

	const displayName = person && me.name.trim() !== "" ? me.name : chrome("me");

	return (
		<nav aria-label={t("apps")} className={styles.nav} data-island-rail-nav="">
			{person ? (
				<a
					aria-current={now === "inbox" ? "page" : undefined}
					aria-label={waiting === 0 ? coding("inbox") : coding("inboxCount", formatNumber(waiting), waiting === 1)}
					className={styles.row}
					data-island-global="inbox"
					href={href(homePath([INBOX], CodingApp))}
				>
					<span aria-hidden="true" className={styles.icon}>
						<InboxIcon />
					</span>
					<span className={styles.label}>{coding("inbox")}</span>
					{waiting > 0 ? (
						<span aria-hidden="true" className={styles.badge} data-island-waiting={waiting}>
							{waiting > 99 ? "99+" : waiting}
						</span>
					) : null}
				</a>
			) : null}

			{info?.present === true ? (
				<a
					aria-current={now === "settings" ? "page" : undefined}
					className={styles.row}
					data-island-global="settings"
					href={href(homePath([SETTINGS], CodingApp))}
				>
					<span aria-hidden="true" className={styles.icon}>
						<SettingsIcon />
					</span>
					<span className={styles.label}>{coding("settings")}</span>
				</a>
			) : null}

			{person ? (
				<a className={styles.row} data-island-account="" href={modalHref(MeModalRoute)}>
					<span aria-hidden="true" className={styles.icon}>
						<PersonIcon />
					</span>
					<span className={styles.label}>{displayName}</span>
				</a>
			) : null}
		</nav>
	);
}

// The band of tabs over a pane, with the session's name before them where the chat is. The built-in band can't be
// wrapped, so this draws the band over the same model and leaves each tab, its menu and its drag to the built-in ones.

import { Tabs } from "@earendil-works/elanor-react";
import { SessionWorkspace } from "@earendil-works/pi-roam/v1/sessions";
import { useMessages, useNames, usePageView } from "@earendil-works/pi-roam/v1/web";
import { PaneTab, type PaneTabBarProps, PaneTabMenu } from "@earendil-works/pi-roam/v1/web/layout";
import { Fragment } from "react";
import { messages } from "./messages.ts";
import styles from "./tab-bar.module.css";

/** The coding app's name for the chat's pane. */
const CHAT = "transcript";

export function IslandTabBar({ band, tabs, focused, insertBefore, end, actions }: PaneTabBarProps) {
	const { t } = useMessages(messages);
	const active = tabs.find((tab) => tab.active);
	const insert = <span className={styles.insert} data-pane-insert="" />;
	return (
		<div {...band} className={styles.band} data-focused={focused ? "" : undefined} data-island-band="">
			{tabs.some((tab) => tab.pane === CHAT) ? <SessionName /> : null}
			<Tabs.Root className={styles.tabs} value={active?.pane ?? null}>
				<Tabs.List aria-label={t("tabs")} className={styles.list}>
					{tabs.map((tab, index) => (
						<Fragment key={tab.pane}>
							{insertBefore === tab.pane ? insert : null}
							<PaneTab actions={actions} index={index} tab={tab} tabs={tabs} />
						</Fragment>
					))}
					{insertBefore === null ? insert : null}
				</Tabs.List>
			</Tabs.Root>
			{end === undefined || end === null ? null : (
				<span className={styles.end} data-pane-group-end="">
					{end}
				</span>
			)}
			{active === undefined ? null : (
				<PaneTabMenu onClose={actions.close} onShow={actions.show} shown={active.pane} tabs={tabs} />
			)}
		</div>
	);
}

/** The shown session's name and the place it is in. */
function SessionName() {
	const names = useNames();
	const shown = usePageView();
	if (shown.kind !== "app") return null;
	const at = shown.path.findIndex((row) => row.kind === SessionWorkspace.name);
	const session = shown.path[at];
	if (session === undefined) return null;
	// The first row is Pi itself, which every session is in.
	const place = at > 1 ? shown.path[at - 1] : undefined;
	return (
		<h1 className={styles.name} data-island-session="">
			<span className={styles.title}>{names.place(session.kind, session.name)}</span>
			{place === undefined ? null : <span className={styles.place}>{names.place(place.kind, place.name)}</span>}
		</h1>
	);
}

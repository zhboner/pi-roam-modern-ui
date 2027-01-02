// The coding rail's foot: the same row of icons on a desktop and in a phone's drawer. Things layers, Pi's Settings, the
// person's account and the Plugins status (handed over by title-bar.tsx), then at the end Collapse on a desktop, or the
// way Home on a phone. In a bar shared with the host the account and the status stay in that bar.

import { IconButton, Sidebar, Tooltip } from "@earendil-works/elanor-react";
import { PI_WORKSPACE } from "@earendil-works/pi-roam/v1";
import { CodingApp, messages as codingMessages } from "@earendil-works/pi-roam/v1/coding";
import {
	DockToRightIcon,
	homePath,
	InboxIcon,
	PersonIcon,
	PiMark,
	SettingsIcon,
	useLinkHref,
	useMe,
	useMessages,
	useNarrowViewport,
	usePageView,
	useWorkspace,
} from "@earendil-works/pi-roam/v1/web";
import { messages as chromeMessages, MeModalRoute, useSharedPhoneBar } from "@earendil-works/pi-roam/v1/web/chrome";
import type { RailFootModel } from "@earendil-works/pi-roam/v1/web/coding";
import { useModalRouteHref, useRoute } from "@earendil-works/pi-roam/v1/web/kit";
import styles from "./rail-foot.module.css";
import { railPluginsSlot } from "./rail-plugins-slot.ts";

const SETTINGS = "~settings";
const INFO = ["info"] as const;

const TURN = {
	none: { next: "content", label: "showContent", lit: 1 },
	content: { next: "all", label: "showAllThings", lit: 2 },
	all: { next: "none", label: "hideThings", lit: 3 },
} as const;

export function IslandRailFoot({ model }: { readonly model: RailFootModel }) {
	const { t } = useMessages(codingMessages);
	const { t: chrome } = useMessages(chromeMessages);
	const href = useLinkHref();
	const modalHref = useModalRouteHref();
	const narrow = useNarrowViewport();
	const sharedPhoneBar = useSharedPhoneBar();
	const keepGlobal = narrow || sharedPhoneBar;
	const { frame, settings, inbox, things } = model;
	const collapsed = frame.kind === "sidebar" && frame.collapsed;
	const side = collapsed ? "inline-end" : "top";
	const layer = TURN[things.shown];

	const page = usePageView();
	const route = useRoute();
	const pi = useWorkspace(PI_WORKSPACE, INFO);
	const hasSettings = pi.kind === "ready" && pi.held.data.info.present === true;
	const settingsActive =
		(page.kind === "app" && page.app.id === CodingApp && page.piece[0] === SETTINGS) ||
		(route.kind === "target" && route.face.kind === "settings");
	const me = useMe();
	const person = me?.kind === "person";
	const displayName = person && me.name.trim() !== "" ? me.name : chrome("me");

	const inboxButton =
		inbox === undefined ? null : (
			<IconButton
				aria-current={inbox.pressed ? "page" : undefined}
				aria-label={inbox.label}
				aria-pressed={inbox.pressed}
				className={styles.icon}
				data-coding-inbox-entry=""
				hierarchy="tertiary"
				onClick={inbox.toggle}
				title={inbox.tip}
			>
				<span className={styles.inbox}>
					<InboxIcon />
					{inbox.waiting ? <span aria-hidden="true" className={styles.dot} data-coding-inbox-badge="" /> : null}
				</span>
			</IconButton>
		);

	return (
		<div className={styles.foot} data-coding-rail-foot="" data-collapsed={collapsed ? "" : undefined}>
			{!collapsed ? (
				<Tooltip.Root>
					<Tooltip.Trigger
						render={
							<IconButton
								aria-label={t(layer.label)}
								className={styles.icon}
								data-coding-things-switch={things.shown}
								hierarchy="tertiary"
								onClick={() => things.show(layer.next)}
							>
								<Layers lit={layer.lit} />
							</IconButton>
						}
					/>
					<Tooltip.Portal>
						<Tooltip.Positioner side="top">
							<Tooltip.Popup>{t(layer.label)}</Tooltip.Popup>
						</Tooltip.Positioner>
					</Tooltip.Portal>
				</Tooltip.Root>
			) : null}

			{/* The folded rail has no room for the Inbox at its top. */}
			{collapsed ? inboxButton : null}

			{!keepGlobal && hasSettings ? (
				<Tooltip.Root>
					<Tooltip.Trigger
						render={
							<a
								aria-current={settingsActive ? "page" : undefined}
								aria-label={t("settings")}
								className={styles.linkIcon}
								data-island-foot-settings=""
								href={href(homePath([SETTINGS], CodingApp))}
							>
								<SettingsIcon />
							</a>
						}
					/>
					<Tooltip.Portal>
						<Tooltip.Positioner side={side}>
							<Tooltip.Popup>{t("settings")}</Tooltip.Popup>
						</Tooltip.Positioner>
					</Tooltip.Portal>
				</Tooltip.Root>
			) : null}

			{keepGlobal && settings !== undefined ? (
				<IconButton
					aria-label={t("settings")}
					aria-pressed={settings.pressed}
					className={styles.icon}
					data-coding-pi-settings={settings.pressed ? "on" : "off"}
					hierarchy="tertiary"
					onClick={settings.toggle}
					title={t("settings")}
				>
					<SettingsIcon />
				</IconButton>
			) : null}

			{!sharedPhoneBar && person ? (
				<Tooltip.Root>
					<Tooltip.Trigger
						render={
							<a
								aria-label={displayName}
								className={styles.linkIcon}
								data-island-foot-account=""
								href={modalHref(MeModalRoute)}
							>
								<PersonIcon />
							</a>
						}
					/>
					<Tooltip.Portal>
						<Tooltip.Positioner side={side}>
							<Tooltip.Popup>{displayName}</Tooltip.Popup>
						</Tooltip.Positioner>
					</Tooltip.Portal>
				</Tooltip.Root>
			) : null}

			{sharedPhoneBar ? null : <span className={styles.plugins} ref={railPluginsSlot} />}

			{!collapsed ? <span className={styles.spacer} /> : null}

			{keepGlobal && !collapsed ? (
				<Tooltip.Root>
					<Tooltip.Trigger
						render={
							// biome-ignore lint/a11y/useAnchorContent: label names the link.
							<a
								aria-label={t("home")}
								className={styles.mark}
								data-coding-pi-mark=""
								href={href(homePath([]))}
							/>
						}
					>
						<PiMark size={18} />
					</Tooltip.Trigger>
					<Tooltip.Portal>
						<Tooltip.Positioner side={side}>
							<Tooltip.Popup>{t("home")}</Tooltip.Popup>
						</Tooltip.Positioner>
					</Tooltip.Portal>
				</Tooltip.Root>
			) : null}

			{frame.kind === "sidebar" ? (
				<Sidebar.Trigger
					aria-expanded={!collapsed}
					aria-label={t(collapsed ? "expandRail" : "collapseRail")}
					// biome-ignore lint/a11y/useValidAriaValues: `aria-expanded` conveys disclosure state.
					aria-pressed={undefined}
					className={styles.collapse}
					data-coding-rail-collapse=""
					title={t(collapsed ? "expandRail" : "collapseRail")}
				>
					<DockToRightIcon aria-hidden="true" />
				</Sidebar.Trigger>
			) : null}
		</div>
	);
}

function Layers({ lit }: { readonly lit: 1 | 2 | 3 }) {
	return (
		<svg aria-hidden="true" className={styles.layers} data-lit={lit} viewBox="0 0 16 16">
			<path d="M8 1.5 14.5 5 8 8.5 1.5 5z" />
			<path d="M1.5 8 8 11.5 14.5 8" />
			<path d="M1.5 11 8 14.5 14.5 11" />
		</svg>
	);
}

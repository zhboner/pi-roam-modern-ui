// The coding rail's footer: on desktop, Home, Inbox and Settings live in the top bar's app switcher (title-bar.tsx),
// so the rail foot stays minimal with just the things-layer switch and the collapse trigger. On phones and shared host
// bars, it keeps Home, Inbox and Settings so nothing is lost.

import { IconButton, Sidebar, Tooltip } from "@earendil-works/elanor-react";
import { messages as codingMessages } from "@earendil-works/pi-roam/v1/coding";
import {
	DockToRightIcon,
	homePath,
	InboxIcon,
	PiMark,
	SettingsIcon,
	useLinkHref,
	useMessages,
	useNarrowViewport,
} from "@earendil-works/pi-roam/v1/web";
import { useSharedPhoneBar } from "@earendil-works/pi-roam/v1/web/chrome";
import type { RailFootModel } from "@earendil-works/pi-roam/v1/web/coding";
import styles from "./rail-foot.module.css";

const TURN = {
	none: { next: "content", label: "showContent", lit: 1 },
	content: { next: "all", label: "showAllThings", lit: 2 },
	all: { next: "none", label: "hideThings", lit: 3 },
} as const;

export function IslandRailFoot({ model }: { readonly model: RailFootModel }) {
	const { t } = useMessages(codingMessages);
	const href = useLinkHref();
	const narrow = useNarrowViewport();
	const sharedPhoneBar = useSharedPhoneBar();
	const keepGlobal = narrow || sharedPhoneBar;
	const { frame, settings, inbox, things } = model;
	const collapsed = frame.kind === "sidebar" && frame.collapsed;
	const side = collapsed ? "inline-end" : "top";
	const layer = TURN[things.shown];

	return (
		<div className={styles.foot} data-coding-rail-foot="" data-collapsed={collapsed ? "" : undefined}>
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

			{!keepGlobal ? <span className={styles.plugins} data-island-rail-plugins="" /> : null}

			{!collapsed ? <span className={styles.spacer} /> : null}

			{keepGlobal && inbox !== undefined ? (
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

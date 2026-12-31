// Primary navigation rows right below "+ New" in the coding rail: Home, Coding, any other listed apps, Inbox (with
// waiting count) and Pi Settings — one compact row per entry, matching the session rows below.

import { type Context, formatNumber, map, PI_WORKSPACE, RequestInbox, str } from "@earendil-works/pi-roam/v1";
import { CodingApp, messages as codingMessages } from "@earendil-works/pi-roam/v1/coding";
import {
	Apps,
	homePath,
	InboxIcon,
	PiMark,
	SettingsIcon,
	useAction,
	useHeld,
	useLinkHref,
	useMe,
	useMessages,
	useMessageText,
	usePageSlot,
	usePageView,
	useRegistry,
	useWorkspace,
	plugin as webPlugin,
} from "@earendil-works/pi-roam/v1/web";
import { useDrawnPage, useRoute } from "@earendil-works/pi-roam/v1/web/kit";
import { type ComponentType, useEffect, useMemo, useState } from "react";
import { messages } from "./messages.ts";
import styles from "./rail-nav.module.css";

const PI_HOME = "pi.home.app";
const INBOX = "~inbox";
const SETTINGS = "~settings";
const INFO = ["info"] as const;
const REVISION = ["revision"] as const;

const web = webPlugin("pi-roam-theme-island");
const LeftAt = web.pageSlot<Readonly<Record<string, string>>>("left-at", {
	initial: {},
	stored: { version: 1, schema: map(str()) },
});

const HomeMark = () => <PiMark size={14} />;

function useAppPlaces() {
	const next = usePageView();
	const page = useDrawnPage(next);
	const route = useRoute();
	const [left, setLeft] = usePageSlot(LeftAt);
	const inbox = page.kind === "app" && page.app.id === CodingApp && page.piece[0] === INBOX;
	const settings = page.kind === "app" && page.piece[0] === SETTINGS;
	const now = page.kind === "app" && !inbox ? page.app.id : undefined;
	const onItsWay = route.kind === "at";
	const arrived = !settings && !onItsWay && page === next && now !== undefined;
	const address = addressOf(window.location);

	useEffect(() => {
		if (!arrived || now === undefined) return;
		setLeft((kept) => (kept[now] === address ? kept : { ...kept, [now]: address }));
	}, [arrived, now, address, setLeft]);

	return {
		now,
		at: (app: string) =>
			(isSettingsPath(left[app] ?? "") ? undefined : left[app]) ??
			homePath([], app as Parameters<typeof homePath>[1]),
	};
}

function addressOf({ pathname, search }: Location): string {
	const asked = new URLSearchParams(search);
	asked.delete("modal");
	const rest = asked.toString();
	return rest === "" ? pathname : `${pathname}?${rest}`;
}

const isSettingsPath = (address: string) => /\/~settings(?=[/?]|$)/.test(address);

function useGlobalPlace(): "inbox" | "settings" | undefined {
	const page = usePageView();
	const route = useRoute();
	if (page.kind === "app" && page.app.id === CodingApp && page.piece[0] === INBOX) return "inbox";
	return route.kind === "target" && route.face.kind === "settings" ? "settings" : undefined;
}

type GlobalEntry = {
	readonly id: "inbox" | "settings";
	readonly title: string;
	readonly label: string;
	readonly waiting: number;
	readonly Icon: ComponentType;
	readonly path: string;
	readonly now: boolean;
};

function useGlobals(): readonly GlobalEntry[] {
	const { t } = useMessages(codingMessages);
	const now = useGlobalPlace();
	const pi = useWorkspace(PI_WORKSPACE, INFO);
	const info = pi.kind === "ready" ? pi.held.data.info : undefined;
	const person = useMe()?.kind === "person";
	const waiting = useWaitingCount(person);
	return [
		...(person
			? [
					{
						id: "inbox" as const,
						title: t("inbox"),
						label: waiting === 0 ? t("inbox") : t("inboxCount", formatNumber(waiting), waiting === 1),
						waiting,
						Icon: InboxIcon,
						path: homePath([INBOX], CodingApp),
						now: now === "inbox",
					},
				]
			: []),
		...(info?.present === true
			? [
					{
						id: "settings" as const,
						title: t("settings"),
						label: t("settings"),
						waiting: 0,
						Icon: SettingsIcon,
						path: `/w/${info.workspace}/settings`,
						now: now === "settings",
					},
				]
			: []),
	];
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
	const text = useMessageText();
	const href = useLinkHref();
	const registered = useRegistry(Apps);
	const { now, at } = useAppPlaces();
	const globals = useGlobals();

	const apps = useMemo(() => {
		const listed = [...(registered?.byId.values() ?? [])].flatMap(({ value }) => (value.listed ? [value] : []));
		const rank = (id: string) => (id === PI_HOME ? 0 : id === CodingApp ? 1 : 2);
		return listed.sort((a, b) => rank(a.id) - rank(b.id));
	}, [registered]);

	return (
		<nav aria-label={t("apps")} className={styles.nav} data-island-rail-nav="">
			{apps.map(({ id, title, icon }) => {
				const Icon = id === PI_HOME ? HomeMark : icon;
				const label = text(title);
				const isCurrent = id === now;
				const target = id === PI_HOME ? homePath([]) : at(id);
				return (
					<a
						aria-current={isCurrent ? "page" : undefined}
						className={styles.row}
						data-island-app={id}
						href={href(target)}
						key={id}
					>
						<span aria-hidden="true" className={styles.icon}>
							<Icon />
						</span>
						<span className={styles.label}>{label}</span>
					</a>
				);
			})}
			{globals.map(({ id, title, label, waiting, Icon, path, now: isCurrent }) => (
				<a
					aria-current={isCurrent ? "page" : undefined}
					aria-label={label}
					className={styles.row}
					data-island-global={id}
					href={href(path)}
					key={id}
				>
					<span aria-hidden="true" className={styles.icon}>
						<Icon />
					</span>
					<span className={styles.label}>{title}</span>
					{waiting > 0 ? (
						<span aria-hidden="true" className={styles.badge} data-island-waiting={waiting}>
							{waiting > 99 ? "99+" : waiting}
						</span>
					) : null}
				</a>
			))}
		</nav>
	);
}

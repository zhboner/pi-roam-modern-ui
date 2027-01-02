// The rail, in place of Roam's own view of it: the same sections over the same model, but sessions nothing happened in
// for a day leave the tree for a group of their own (inactive.ts), and that group and Archive stay at the rail's foot
// while the list scrolls. Opened, a group rises from there and scrolls by itself. One is open at a time.

import { Button, SideNavigation } from "@earendil-works/elanor-react";
import { bool, type SelectionRow, type WorkspaceId } from "@earendil-works/pi-roam/v1";
import { CodingApp, messages as codingMessages } from "@earendil-works/pi-roam/v1/coding";
import { SessionWorkspace } from "@earendil-works/pi-roam/v1/sessions";
import {
	ErrorLine,
	HistoryIcon,
	KeyboardArrowDownIcon,
	plugin,
	useAction,
	useMessages,
	useMessageText,
	usePageSlot,
	useSelection,
} from "@earendil-works/pi-roam/v1/web";
import {
	type HeldLevel,
	type LevelModel,
	type RailModel,
	type RailRow,
	RailRowView,
} from "@earendil-works/pi-roam/v1/web/coding";
import { type CSSProperties, type MouseEvent, memo, type ReactNode, useEffect, useMemo, useRef, useState } from "react";
import { isInactive } from "./inactive.ts";
import { messages } from "./messages.ts";
import { RailNew } from "./rail-new.tsx";
import { RailSessions } from "./rail-sessions.ts";
import styles from "./rail-view.module.css";

const ARCHIVE = "pi.coding.archive-section";

/** Whether the person left the group open, on this device. */
const InactiveOpen = plugin("pi-roam-theme-island").pageSlot<boolean>("inactive-open", {
	initial: false,
	stored: { version: 1, schema: bool() },
});

/** How often the rail looks at the time. Each look may draw the whole rail, and a day needs no better. */
const LOOK = 10 * 60 * 1000;

function useNow(): number {
	const [now, setNow] = useState(Date.now);
	useEffect(() => {
		const timer = setInterval(() => setNow(Date.now()), LOOK);
		return () => clearInterval(timer);
	}, []);
	return now;
}

export function IslandRailView({ model: whole }: { readonly model: RailModel }) {
	const { t } = useMessages(codingMessages);
	const island = useMessages(messages);
	const text = useMessageText();
	const now = useNow();
	const sessions = useSelection(RailSessions, { workspace: whole.root, screen: CodingApp });
	// Without the list (a guest may not hold it) the group can't show them, so the tree keeps them.
	const listed = sessions.kind === "ready";
	const model = useMemo(() => (listed ? withoutInactive(whole, now) : whole), [whole, listed, now]);
	const { root, sections } = model;
	const header = sections.filter(({ slot }) => slot === "header");
	const body = sections.filter(({ slot, part }) => slot === "body" && part !== ARCHIVE);
	const Archive = sections.find(({ part }) => part === ARCHIVE)?.component;
	// Roam says "Nothing here yet" in a project whose sessions all left for the group. The stylesheet says this instead.
	const words = { "--island-no-active": JSON.stringify(island.t("noActive")) } as CSSProperties;
	return (
		<nav
			aria-label={t("rail")}
			className={styles.rail}
			data-coding-rail={root}
			data-island-sorted={listed ? "" : undefined}
			style={words}
		>
			<div className={styles.actions} data-coding-rail-actions="">
				<RailNew model={model} />
				{header.map(({ part, component: Section }) => (
					<Section key={part} model={model} root={root} />
				))}
			</div>
			<div className={styles.browse} data-coding-browse="">
				{body.map(({ part, title, component: Section }) => (
					<section className={styles.section} data-coding-section={part} key={part}>
						{title === undefined ? null : <h3 className={styles.title}>{text(title)}</h3>}
						<Section model={model} root={root} />
					</section>
				))}
			</div>
			<Dock root={root}>
				{listed ? (
					<Inactive
						model={model}
						more={sessions.moreAfter ? sessions.more : undefined}
						now={now}
						rows={sessions.rows}
					/>
				) : null}
				{Archive === undefined ? null : <Archive model={model} root={root} />}
			</Dock>
		</nav>
	);
}

const ARCHIVE_FOLD = "[data-coding-archive-fold]";

/** The two groups at the foot. Opening one folds the other; Archive's fold is Roam's own, so this presses its line. */
function Dock({ root, children }: { readonly root: WorkspaceId; readonly children: ReactNode }) {
	const dock = useRef<HTMLDivElement>(null);
	const [open, setOpen] = usePageSlot(InactiveOpen, root);
	const foldArchive = () => dock.current?.querySelector<HTMLElement>(`${ARCHIVE_FOLD}[aria-expanded="true"]`)?.click();
	// biome-ignore lint/correctness/useExhaustiveDependencies: also where the page starts with both left open.
	useEffect(() => {
		if (open) foldArchive();
	}, [open]);
	const onClickCapture = (event: MouseEvent<HTMLDivElement>) => {
		const line = event.target instanceof Element ? event.target.closest("[aria-expanded]") : null;
		if (!line?.matches(`${ARCHIVE_FOLD}, [data-island-inactive-fold]`)) return;
		const opens = line.getAttribute("aria-expanded") === "false";
		const shown = event.currentTarget.querySelector<HTMLElement>(
			"[data-island-inactive-rows], [data-coding-archived]",
		);
		// The rows that open start at the height of those that fold, so the foot doesn't drop in between.
		const from = opens ? (shown?.offsetHeight ?? 0) : 0;
		if (opens && line.matches(ARCHIVE_FOLD)) setOpen(false);
		else if (opens) foldArchive();
		event.currentTarget.style.setProperty("--dock-from", `${from}px`);
	};
	return (
		<div className={styles.dock} data-island-rail-dock="" onClickCapture={onClickCapture} ref={dock}>
			{children}
		</div>
	);
}

/** `model` with a level's inactive sessions left out. */
function withoutInactive(model: RailModel, now: number): RailModel {
	// The rows are drawn anew only when their level's object changes, as in Roam's own model.
	const levels = new WeakMap<HeldLevel, LevelModel>();
	return {
		...model,
		level: (held) => {
			const kept = levels.get(held);
			if (kept !== undefined) return kept;
			const level = model.level(held);
			const sessions = level.sessions.filter(
				(row) => row.kind !== "workspace" || row.presence.kind !== "present" || !isInactive(row.presence, now),
			);
			const active = sessions.length === level.sessions.length ? level : { ...level, sessions };
			levels.set(held, active);
			return active;
		},
	};
}

type More = Extract<ReturnType<typeof useSelection>, { readonly kind: "ready" }>["more"];

/** The group: a line that opens it, and while open its sessions from every project, the last active first. */
function Inactive({
	model,
	rows,
	more,
	now,
}: {
	readonly model: RailModel;
	readonly rows: readonly SelectionRow<WorkspaceId>[];
	readonly more: More | undefined;
	readonly now: number;
}) {
	const { t } = useMessages(messages);
	const [open, setOpen] = usePageSlot(InactiveOpen, model.root);
	const inactive = useMemo(() => rows.filter((row) => isInactive(row, now)), [rows, now]);
	if (inactive.length === 0 && more === undefined) return null;
	return (
		<div data-island-inactive={open ? "open" : "folded"}>
			<SideNavigation.Root>
				<SideNavigation.List>
					<SideNavigation.Item>
						<Button
							aria-expanded={open}
							className={styles.fold}
							data-island-inactive-fold=""
							hierarchy="tertiary"
							onClick={() => setOpen(!open)}
						>
							<span className={styles.icon}>
								<HistoryIcon />
							</span>
							<span className={styles.name}>{t("inactive")}</span>
							<span aria-hidden className={styles.chevron}>
								<KeyboardArrowDownIcon />
							</span>
						</Button>
					</SideNavigation.Item>
				</SideNavigation.List>
			</SideNavigation.Root>
			{open ? (
				<SideNavigation.Root
					aria-label={t("inactive")}
					data-island-inactive-rows=""
					style={{ "--rail-depth": 1 } as CSSProperties}
				>
					<SideNavigation.List>
						{inactive.map((row) => (
							<InactiveItem key={row.row} model={model} row={row} />
						))}
						{more === undefined ? null : <MoreItem found={inactive.length > 0} more={more} />}
					</SideNavigation.List>
				</SideNavigation.Root>
			) : null}
		</div>
	);
}

const InactiveItem = memo(function InactiveItem({
	row,
	model,
}: {
	readonly row: SelectionRow<WorkspaceId>;
	readonly model: RailModel;
}) {
	const railRow = useMemo(() => railRowOf(row), [row]);
	return (
		<SideNavigation.Item data-coding-item={row.row} data-coding-item-of="session">
			<RailRowView model={model} row={railRow} />
		</SideNavigation.Item>
	);
});

/** A Selection's row as the rail's: all it knows of the path is the session's place. */
function railRowOf({ row, parent, name, touchedAt, attention, summary, marks }: SelectionRow<WorkspaceId>): RailRow {
	return {
		kind: "workspace",
		workspace: row,
		workspaceKind: SessionWorkspace.name,
		name,
		path: [parent, row],
		presence: { kind: "present", touchedAt, attention, summary, marks },
		access: undefined,
	};
}

/** The next page. It loads by itself until an inactive session is `found`: the first pages may all be today's. */
function MoreItem({ found, more }: { readonly found: boolean; readonly more: More }) {
	const { t } = useMessages(codingMessages);
	const { run, pending, error } = useAction();
	const idle = !found && !pending && error === undefined;
	useEffect(() => {
		if (idle) void run(more);
	}, [idle, run, more]);
	return (
		<SideNavigation.Item>
			<Button className={styles.more} disabled={pending} hierarchy="tertiary" onClick={() => run(more)}>
				{t("more")}
			</Button>
			<ErrorLine text={error} />
		</SideNavigation.Item>
	);
}

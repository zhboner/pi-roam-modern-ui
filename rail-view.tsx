// The rail, in place of Roam's own view of it: the same sections over the same model, but sessions nothing happened in
// for a day leave the tree for a group of their own (inactive.ts), and that group and Archive stay at the rail's foot
// while the list scrolls. Opened, a group rises from there and scrolls by itself (rail-dock.tsx). Sessions that need the
// person leave the tree too, for a group above everything else (attention-rows.tsx).

import { Button, SideNavigation } from "@earendil-works/elanor-react";
import { bool, type SelectionRow, type WorkspaceId } from "@earendil-works/pi-roam/v1";
import { CodingApp, messages as codingMessages } from "@earendil-works/pi-roam/v1/coding";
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
import { type HeldLevel, type LevelModel, type RailModel, RailRowView } from "@earendil-works/pi-roam/v1/web/coding";
import { type CSSProperties, memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AsksRead, useAsks } from "./asks.ts";
import { type Attention, AttentionGroup, AttentionNotice, railRowOf, useAttention } from "./attention-rows.tsx";
import { isInactive } from "./inactive.ts";
import { InactiveRows } from "./inactive-rows.tsx";
import { useListMotion } from "./list-motion.ts";
import { messages } from "./messages.ts";
import { RailDock } from "./rail-dock.tsx";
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
	const browse = useRef<HTMLDivElement>(null);
	useListMotion(browse);
	const asks = useAsks();
	const attention = useAttention(whole.root, sessions, asks);
	const { ids, settled } = attention;
	const model = useMemo(
		() => (listed ? withoutGrouped(whole, now, { ids, settled }) : whole),
		[whole, listed, now, ids, settled],
	);
	const { root, sections } = model;
	const [inactiveOpen] = usePageSlot(InactiveOpen, root);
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
			data-island-attention={attention.ready ? "" : undefined}
			data-island-sorted={listed ? "" : undefined}
			style={words}
		>
			<div className={styles.actions} data-coding-rail-actions="">
				<RailNew model={model} />
				<AsksRead value={asks}>
					{header.map(({ part, component: Section }) => (
						<Section key={part} model={model} root={root} />
					))}
				</AsksRead>
			</div>
			<div className={styles.browse} data-coding-browse="" ref={browse}>
				<AttentionGroup attention={attention} model={whole} />
				{body.map(({ part, title, component: Section }) => (
					<section className={styles.section} data-coding-section={part} key={part}>
						{title === undefined ? null : <h3 className={styles.title}>{text(title)}</h3>}
						<Section model={model} root={root} />
					</section>
				))}
			</div>
			<RailDock inactiveOpen={listed && inactiveOpen}>
				{listed ? (
					<Inactive
						attention={attention}
						model={model}
						more={sessions.moreAfter ? sessions.more : undefined}
						now={now}
						rows={sessions.rows}
					/>
				) : null}
				{Archive === undefined ? null : <Archive model={model} root={root} />}
			</RailDock>
			<AttentionNotice attention={attention} />
		</nav>
	);
}

/** `model` with a level's inactive sessions left out, and those that need the person. */
function withoutGrouped(
	model: RailModel,
	now: number,
	{ ids, settled }: Pick<Attention, "ids" | "settled">,
): RailModel {
	// The rows are drawn anew only when their level's object changes, as in Roam's own model.
	const levels = new WeakMap<HeldLevel, LevelModel>();
	return {
		...model,
		level: (held) => {
			const kept = levels.get(held);
			if (kept !== undefined) return kept;
			const level = model.level(held);
			const sessions = level.sessions.flatMap((row) => {
				if (row.kind !== "workspace" || row.presence.kind !== "present") return [row];
				if (ids.has(row.workspace)) return [];
				const presence = settled(row.workspace, row.presence);
				if (isInactive(presence, now)) return [];
				return [presence === row.presence ? row : { ...row, presence }];
			});
			const same =
				sessions.length === level.sessions.length && sessions.every((row, at) => row === level.sessions[at]);
			const active = same ? level : { ...level, sessions };
			levels.set(held, active);
			return active;
		},
	};
}

type More = Extract<ReturnType<typeof useSelection>, { readonly kind: "ready" }>["more"];

/** The group: a line that opens it, and while open its sessions from every project, the last active first. */
function Inactive({
	attention: { ids, settled },
	model,
	rows,
	more,
	now,
}: {
	readonly attention: Attention;
	readonly model: RailModel;
	readonly rows: readonly SelectionRow<WorkspaceId>[];
	readonly more: More | undefined;
	readonly now: number;
}) {
	const { t } = useMessages(messages);
	const [open, setOpen] = usePageSlot(InactiveOpen, model.root);
	const inactive = useMemo(
		() => rows.map((row) => settled(row.row, row)).filter((row) => !ids.has(row.row) && isInactive(row, now)),
		[rows, now, ids, settled],
	);
	const drawRow = useCallback((row: SelectionRow<WorkspaceId>) => <InactiveRow model={model} row={row} />, [model]);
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
				<InactiveRows
					label={t("inactive")}
					more={
						more === undefined ? null : (
							<MoreItem at={inactive.length + 1} found={inactive.length > 0} more={more} />
						)
					}
					rows={inactive}
				>
					{drawRow}
				</InactiveRows>
			) : null}
		</div>
	);
}

const InactiveRow = memo(function InactiveRow({
	row,
	model,
}: {
	readonly row: SelectionRow<WorkspaceId>;
	readonly model: RailModel;
}) {
	const railRow = useMemo(() => railRowOf(row), [row]);
	return <RailRowView model={model} row={railRow} />;
});

/**
 * The next page, item `at` of the list. It loads by itself until an inactive session is `found`: the first pages may all
 * be today's.
 */
function MoreItem({ at, found, more }: { readonly at: number; readonly found: boolean; readonly more: More }) {
	const { t } = useMessages(codingMessages);
	const { run, pending, error } = useAction();
	const idle = !found && !pending && error === undefined;
	useEffect(() => {
		if (idle) void run(more);
	}, [idle, run, more]);
	return (
		<SideNavigation.Item aria-posinset={at} aria-setsize={at}>
			<Button className={styles.more} disabled={pending} hierarchy="tertiary" onClick={() => run(more)}>
				{t("more")}
			</Button>
			<ErrorLine text={error} />
		</SideNavigation.Item>
	);
}

// The rail's Needs attention group, above everything else: the sessions of every project that ask the person something,
// failed, or have an answer they haven't read (attention.ts says which). Clear empties it at once. What the person is
// then done with is written only when its Undo is over, since a read mark can't be taken back.

import { Button, SideNavigation } from "@earendil-works/elanor-react";
import {
	bool,
	isChordError,
	MyMarks,
	type SelectionRow,
	sessionOf,
	type WorkspaceId,
} from "@earendil-works/pi-roam/v1";
import { CodingApp } from "@earendil-works/pi-roam/v1/coding";
import { ReadAt, SessionWorkspace } from "@earendil-works/pi-roam/v1/sessions";
import {
	ErrorLine,
	KeyboardArrowDownIcon,
	messageOf,
	plugin,
	useAction,
	useHeld,
	useMessages,
	usePageSlot,
	usePageView,
	useSelection,
} from "@earendil-works/pi-roam/v1/web";
import { type RailModel, type RailRow, RailRowView } from "@earendil-works/pi-roam/v1/web/coding";
import {
	memo,
	useCallback,
	useEffect,
	useEffectEvent,
	useLayoutEffect,
	useMemo,
	useRef,
	useState,
	useSyncExternalStore,
} from "react";
import notice from "./archive-notice.module.css";
import { useLeaving } from "./archive-notice.tsx";
import type { Asks } from "./asks.ts";
import { allSeen, type Item, itemsOf, type Kept, needOf, type Reason, type Seen } from "./attention.ts";
import { AsksCleared, FailureSeen } from "./attention-marks.ts";
import styles from "./attention-rows.module.css";
import { messages } from "./messages.ts";
import { AttentionSessions } from "./rail-sessions.ts";

type Row = SelectionRow<WorkspaceId>;
type Sessions = ReturnType<typeof useSelection<WorkspaceId>>;

/** Whether the group is open, on this device. */
const AttentionOpen = plugin("pi-roam-theme-island").pageSlot<boolean>("attention-open", {
	initial: true,
	stored: { version: 1, schema: bool() },
});

/** How many lines show at first, so that the projects stay in sight. */
const FIRST = 6;

/** How long Undo stays. It waits while the pointer or the focus is on it. */
const STAYS = 8000;

/** A session that asks was busy lately. Older ones than this before the request are not searched for it. */
const SEARCH = 7 * 24 * 60 * 60 * 1000;

const NO_ASKS: readonly number[] = [];
const NO_ROWS: readonly Row[] = [];
const NO_IDS: ReadonlySet<WorkspaceId> = new Set();
const NO_READ = [] as const;

/** One press on Clear: the sessions it took from the group, and what of them the person is done with. */
type Batch = ReadonlyMap<WorkspaceId, Seen>;

export type Attention = {
	/** Whether the lists are in. Without them (a guest may not hold them) there is no group. */
	readonly ready: boolean;
	readonly items: readonly Item<Row>[];
	/** The sessions of `items`. It stays the same object while they do. */
	readonly ids: ReadonlySet<WorkspaceId>;
	/** `facts` of a session as they will be once its Clear is written. */
	readonly settled: <F extends Pick<Row, "marks">>(session: WorkspaceId, facts: F) => F;
	readonly clear: () => void;
	/** The Clear that can still be undone. */
	readonly batch: Batch | undefined;
	readonly undo: () => void;
	readonly commit: () => void;
	readonly error: string | undefined;
};

/** The group's state below `root`. `sessions` are all sessions there, the last active first. */
export function useAttention(root: WorkspaceId, sessions: Sessions, asks: Asks): Attention {
	const urgent = useSelection(AttentionSessions, { workspace: root, screen: CodingApp });
	const ready = urgent.kind === "ready" && sessions.kind === "ready";
	const all = sessions.kind === "ready" ? sessions.rows : NO_ROWS;
	const few = urgent.kind === "ready" ? urgent.rows : NO_ROWS;
	const open = useOpenSession();
	const rows = useMemo(() => new Map([...all, ...few].map((row) => [row.row, row])), [all, few]);
	const asksIn = useCallback((row: WorkspaceId) => asks.bySession.get(sessionOf(row)) ?? NO_ASKS, [asks]);

	// The count has to be whole, so every page is read. A session that asks may be in neither list yet.
	useAllPages(urgent, true);
	useAllPages(sessions, lacks(asks, rows, all));

	const [seen, setSeen] = useState<Batch>(new Map());
	const [batch, setBatch] = useState<Batch>();
	const [last, setLast] = useState<{ open: WorkspaceId | undefined; kept: Kept<Row> }>({ open, kept: undefined });
	let { kept } = last;
	if (last.open !== open) {
		// As the list stood while the person pressed the line.
		const before = itemsOf(rows.values(), { asks: asksIn, seen, open: last.open, kept });
		kept = before.find(({ row }) => row.row === open);
		setLast({ open, kept });
	}
	const items = useMemo(
		() => (ready ? itemsOf(rows.values(), { asks: asksIn, seen, open, kept }) : []),
		[ready, rows, asksIn, seen, open, kept],
	);
	const ids = useSameIds(items);

	const { failure, write, error } = useMarks();
	const openRow = open === undefined ? undefined : rows.get(open);
	const visible = useVisible();
	const unseenFailure =
		visible && openRow !== undefined && needOf(openRow, NO_ASKS)?.reason === "failed" ? openRow : undefined;
	useEffect(() => {
		if (unseenFailure !== undefined) failure(unseenFailure);
	}, [unseenFailure, failure]);

	const forget = (gone: Batch) =>
		setSeen((now) => new Map([...now].filter(([session, each]) => gone.get(session) !== each)));
	const commit = () => {
		if (batch === undefined) return;
		setBatch(undefined);
		// What could not be written comes back.
		void write(batch).then((done) => done || forget(batch));
	};
	const clear = () => {
		commit();
		const cleared = new Map(items.map(({ row }) => [row.row, allSeen(row, asksIn(row.row))]));
		setSeen((now) => new Map([...now, ...cleared]));
		setBatch(cleared);
		setLast({ open, kept: undefined });
	};
	const undo = () => {
		if (batch !== undefined) forget(batch);
		setBatch(undefined);
	};
	const settled = useCallback(
		<F extends Pick<Row, "marks">>(session: WorkspaceId, facts: F): F => {
			const answered = seen.get(session)?.answered ?? 0;
			const read = facts.marks[ReadAt.name];
			if (typeof read !== "number" || read >= answered) return facts;
			return { ...facts, marks: { ...facts.marks, [ReadAt.name]: answered } };
		},
		[seen],
	);
	return { ready, items, ids, settled, clear, batch, undo, commit, error };
}

/** The session the page shows. */
function useOpenSession(): WorkspaceId | undefined {
	const page = usePageView();
	const last = page.kind === "app" || page.kind === "target" ? page.path.at(-1) : undefined;
	return last?.kind === SessionWorkspace.name ? last.workspace : undefined;
}

/** Whether a session that asks is missing from `rows` and may be on a later page of `all`. */
function lacks(asks: Asks, rows: ReadonlyMap<WorkspaceId, Row>, all: readonly Row[]): boolean {
	const known = new Set([...rows.keys()].map(sessionOf));
	const oldest = all.at(-1)?.touchedAt ?? Number.POSITIVE_INFINITY;
	return [...asks.bySession].some(([session, raised]) => !known.has(session) && oldest > Math.min(...raised) - SEARCH);
}

/** Loads the next page of `list` while it is `wanted`. A refusal ends it. */
function useAllPages(list: Sessions, wanted: boolean): void {
	const more = wanted && list.kind === "ready" && list.moreAfter ? list.more : undefined;
	const { run, pending, error } = useAction();
	const idle = !pending && error === undefined;
	useEffect(() => {
		if (idle && more !== undefined) void run(more);
	}, [idle, more, run]);
}

/** The sessions of `items`, the same object while they are the same. */
function useSameIds(items: readonly Item<Row>[]): ReadonlySet<WorkspaceId> {
	const [ids, setIds] = useState(NO_IDS);
	if (ids.size === items.length && items.every(({ row }) => ids.has(row.row))) return ids;
	const next = new Set(items.map(({ row }) => row.row));
	setIds(next);
	return next;
}

function useVisible(): boolean {
	return useSyncExternalStore(
		(changed) => {
			document.addEventListener("visibilitychange", changed);
			return () => document.removeEventListener("visibilitychange", changed);
		},
		() => document.visibilityState === "visible",
	);
}

/** Writes the person's marks: a failure they see, and all of a Clear (`false`: refused, with `error`). */
function useMarks() {
	const hold = useHeld(MyMarks, {}, NO_READ);
	const marks = hold.kind === "ready" ? hold.held : undefined;
	const quiet = useAction(marks).overlap;
	const { overlap, error } = useAction(marks);
	return useMemo(() => {
		const set = async (
			ctx: Parameters<Parameters<typeof overlap>[0]>[0],
			row: WorkspaceId,
			mark: string,
			value: number,
		) => {
			if (value === 0) return;
			try {
				await marks?.plain.set({ workspace: row, row, mark, value }, ctx);
			} catch (refusal) {
				// Another device was further already.
				if (!(isChordError(refusal, "invalid") && messageOf(refusal)?.key === "markBelow")) throw refusal;
			}
		};
		return {
			error,
			failure: (row: Row) => void quiet((ctx) => set(ctx, row.row, FailureSeen.name, row.touchedAt)),
			write: async (batch: Batch): Promise<boolean> => {
				if (marks === undefined) return false;
				const reply = await overlap((ctx) =>
					Promise.all(
						[...batch].flatMap(([session, seen]) => [
							set(ctx, session, ReadAt.name, seen.answered),
							set(ctx, session, FailureSeen.name, seen.failed),
							set(ctx, session, AsksCleared.name, seen.asked),
						]),
					),
				);
				return reply.kind === "done";
			},
		};
	}, [marks, quiet, overlap, error]);
}

/** The group: its label, which folds it, Clear, and its lines. Nothing while no session needs the person. */
export function AttentionGroup({ attention, model }: { readonly attention: Attention; readonly model: RailModel }) {
	const { t } = useMessages(messages);
	const [open, setOpen] = usePageSlot(AttentionOpen, model.root);
	const [whole, setWhole] = useState(false);
	const models = useMemo(() => modelsOf(model), [model]);
	const { items, clear, error } = attention;
	useEmptyProjects(items);
	if (items.length === 0) {
		if (whole) setWhole(false);
		return null;
	}
	const shown = whole || items.length <= FIRST ? items : items.slice(0, FIRST);
	return (
		<section aria-label={t("attention")} className={styles.group} data-island-attention-group="">
			<div className={styles.head}>
				<button
					aria-expanded={open}
					aria-label={t("attentionCount", items.length)}
					className={styles.fold}
					onClick={() => setOpen(!open)}
					type="button"
				>
					<span className={styles.title}>{t("attention")}</span>
					<span className={styles.count}>{items.length}</span>
					<span aria-hidden className={styles.chevron}>
						<KeyboardArrowDownIcon />
					</span>
				</button>
				<button
					aria-label={t("clearAll")}
					className={styles.clear}
					onClick={clear}
					title={t("clearAll")}
					type="button"
				>
					{t("clear")}
				</button>
			</div>
			<ErrorLine text={error} />
			{open ? (
				<SideNavigation.Root aria-label={t("attention")}>
					<SideNavigation.List>
						{shown.map(({ row, now }) => (
							<Line
								key={row.row}
								model={now === undefined ? model : models[now.reason]}
								reason={now?.reason}
								row={row}
							/>
						))}
						{shown.length === items.length ? null : (
							<SideNavigation.Item>
								<Button className={styles.more} hierarchy="tertiary" onClick={() => setWhole(true)}>
									{t("showMore", items.length - shown.length)}
								</Button>
							</SideNavigation.Item>
						)}
					</SideNavigation.List>
				</SideNavigation.Root>
			) : null}
		</section>
	);
}

/**
 * A project whose sessions are all up here says so in their place, through the words rail-view.module.css shows. The
 * page's policy allows no style element.
 */
function useEmptyProjects(items: readonly Item<Row>[]): void {
	const { t } = useMessages(messages);
	const levels = [...new Set(items.map(({ row }) => `[data-coding-level="${row.parent}"]`))].sort().join();
	const words = JSON.stringify(t("allInAttention"));
	useLayoutEffect(() => {
		if (levels === "") return;
		const sheet = new CSSStyleSheet();
		sheet.replaceSync(`${levels} { --island-no-active: ${words} }`);
		document.adoptedStyleSheets.push(sheet);
		return () => {
			document.adoptedStyleSheets = document.adoptedStyleSheets.filter((each) => each !== sheet);
		};
	}, [levels, words]);
}

const Line = memo(function Line({
	row,
	model,
	reason,
}: {
	readonly row: Row;
	readonly model: RailModel;
	readonly reason: Reason | undefined;
}) {
	const railRow = useMemo(() => railRowOf(row), [row]);
	return (
		<SideNavigation.Item data-coding-item={row.row} data-coding-item-of="session" data-island-reason={reason}>
			<RailRowView model={model} row={railRow} />
		</SideNavigation.Item>
	);
});

/** `model` for each reason: a line says it in words where the tree draws a mark. */
function modelsOf(model: RailModel): Record<Reason, RailModel> {
	const saying = (mark: () => React.ReactNode): RailModel => ({
		...model,
		look: (row) => ({ ...model.look(row), mark }),
	});
	return { asked: saying(Asked), failed: saying(Failed), unread: saying(Unread) };
}

const Asked = () => <Words reason="asked" />;
const Failed = () => <Words reason="failed" />;
const Unread = () => <Words reason="unread" />;

function Words({ reason }: { readonly reason: Reason }) {
	const { t } = useMessages(messages);
	return (
		<span className={styles.reason} data-reason={reason}>
			{t(reason)}
		</span>
	);
}

/** A Selection's row as the rail's: all it knows of the path is the session's place. */
export function railRowOf({ row, parent, name, touchedAt, attention, summary, marks }: Row): RailRow {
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

/** The note after Clear, with Undo, where the one after an archive shows. */
export function AttentionNotice({ attention: { batch, undo, commit } }: { readonly attention: Attention }) {
	const { t } = useMessages(messages);
	const [held, setHeld] = useState(false);
	const done = useEffectEvent(commit);
	const output = useRef<HTMLOutputElement>(null);
	const shown = useLeaving(batch, output);
	useEffect(() => {
		if (batch === undefined || held) return;
		const timer = setTimeout(() => done(), STAYS);
		return () => clearTimeout(timer);
	}, [batch, held]);
	return (
		<output
			ref={output}
			onBlur={() => setHeld(false)}
			onFocus={() => setHeld(true)}
			onPointerEnter={() => setHeld(true)}
			onPointerLeave={() => setHeld(false)}
		>
			{shown === undefined ? null : (
				<div className={notice.notice} data-island-cleared={shown.size} inert={batch === undefined}>
					<div className={notice.line}>
						<span className={notice.text}>{t("cleared", shown.size)}</span>
						<button
							className={notice.undo}
							onClick={() => {
								// The note goes from under the pointer, which then never leaves it.
								setHeld(false);
								undo();
							}}
							type="button"
						>
							{t("undo")}
						</button>
					</div>
				</div>
			)}
		</output>
	);
}

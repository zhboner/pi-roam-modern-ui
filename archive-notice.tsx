// The note after a session or project is archived from the rail, with Undo. Roam removes the row without a word. The
// rail's Archive list says what left; a press on the menu's Archive says that this person did it, here.

import type { ArchivedRow, WorkspaceId } from "@earendil-works/pi-roam/v1";
import { CodingApp } from "@earendil-works/pi-roam/v1/coding";
import {
	ErrorLine,
	useAction,
	useArchived,
	useLinks,
	useMessages,
	usePageView,
	useWorkspace,
} from "@earendil-works/pi-roam/v1/web";
import { type RefObject, useEffect, useEffectEvent, useRef, useState } from "react";
import styles from "./archive-notice.module.css";
import { messages } from "./messages.ts";

/** How long the note stays. It waits while the pointer or the focus is on it. */
const STAYS = 8000;

/** What was archived and shown when the person pressed Archive. */
type Press = { readonly known: ReadonlySet<WorkspaceId>; readonly shown: readonly WorkspaceId[] };

export function ArchiveNotice({ root }: { readonly root: WorkspaceId }) {
	// The Archive section's own list (its screen), so the two share one hold.
	const archived = useArchived(root, { screen: CodingApp });
	const rows = archived.kind === "ready" ? archived.rows : undefined;
	const page = usePageView();
	const [press, setPress] = useState<Press>();
	const onClick = useEffectEvent((event: MouseEvent) => {
		if (!(event.target instanceof Element)) return;
		if (event.target.closest('[data-coding-action="pi.coding.archive"]') === null || rows === undefined) return;
		// A note that went from under the pointer never said the pointer left.
		setHeld(false);
		setPress({
			known: new Set(rows.map((row) => row.workspace)),
			shown: page.kind === "app" || page.kind === "target" ? page.path.map((row) => row.workspace) : [],
		});
	});
	useEffect(() => {
		const listen = (event: MouseEvent) => onClick(event);
		document.addEventListener("click", listen, true);
		return () => document.removeEventListener("click", listen, true);
	}, []);
	const row = press === undefined ? undefined : rows?.find((each) => !press.known.has(each.workspace));
	const [held, setHeld] = useState(false);
	// Also ends a press whose archive was refused.
	useEffect(() => {
		if (press === undefined || held) return;
		const timer = setTimeout(() => setPress(undefined), STAYS);
		return () => clearTimeout(timer);
	}, [press, held]);

	const output = useRef<HTMLOutputElement>(null);
	const visible = useLeaving(row, output);
	return (
		<output
			ref={output}
			onBlur={() => setHeld(false)}
			onFocus={() => setHeld(true)}
			onPointerEnter={() => setHeld(true)}
			onPointerLeave={() => setHeld(false)}
		>
			{visible === undefined ? null : (
				<Notice
					key={visible.workspace}
					leaving={!row}
					reopen={press?.shown.includes(visible.workspace) === true}
					row={visible}
				/>
			)}
		</output>
	);
}

/**
 * What the note in `output` shows: `value`, and once that is gone the last one through its exit. A new one takes its
 * place at once.
 */
export function useLeaving<T>(value: T | undefined, output: RefObject<HTMLElement | null>): T | undefined {
	const [last, setLast] = useState<T>();
	useEffect(() => {
		if (value !== undefined) {
			setLast(() => value);
			return;
		}
		if (last === undefined) return;
		let cancelled = false;
		const transitions = output.current?.firstElementChild?.getAnimations() ?? [];
		void Promise.allSettled(transitions.map((animation) => animation.finished)).then(() => {
			if (!cancelled) setLast(undefined);
		});
		return () => {
			cancelled = true;
		};
	}, [value, last, output]);
	return value ?? last;
}

/** The note on `row`. Undo opens it again where the page showed it (`reopen`). */
function Notice({
	row,
	reopen,
	leaving,
}: {
	readonly row: ArchivedRow;
	readonly reopen: boolean;
	readonly leaving: boolean;
}) {
	const { t } = useMessages(messages);
	const links = useLinks();
	const place = useWorkspace(row.parent, ["info"]);
	const move = place.kind === "ready" ? place.held.can.move : undefined;
	const action = useAction();
	return (
		<div className={styles.notice} inert={leaving} data-island-archived={row.workspace}>
			<div className={styles.line}>
				<span className={styles.text} title={row.name}>
					{t("archived", row.name)}
				</span>
				{move === undefined ? null : (
					<button
						className={styles.undo}
						disabled={action.pending}
						onClick={() =>
							action.run(async (ctx) => {
								await move.archiveWorkspace({ workspace: row.workspace, archived: false }, ctx);
								if (reopen) links.open({ kind: "workspace", workspace: row.workspace });
								// The button goes with the note, so the keyboard goes on from the row that is back.
								requestAnimationFrame(() =>
									document
										.querySelector<HTMLElement>(`[data-coding-item="${row.workspace}"] [data-coding-row]`)
										?.focus({ preventScroll: true }),
								);
							})
						}
						type="button"
					>
						{t("undo")}
					</button>
				)}
			</div>
			<ErrorLine text={action.error} />
		</div>
	);
}

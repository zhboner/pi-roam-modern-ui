// The rows of the rail's Inactive group (rail-view.tsx). The group may hold hundreds, and each costs about a
// millisecond to draw, so only those in sight and a few around them are in the page. An empty item as high as the rows
// left out stands for each stretch of them: the list scrolls, and rail-dock.tsx measures and copies it, as if all were
// there.

import { SideNavigation } from "@earendil-works/elanor-react";
import type { SelectionRow, WorkspaceId } from "@earendil-works/pi-roam/v1";
import { type CSSProperties, Fragment, memo, type ReactNode, useCallback, useEffect, useRef, useState } from "react";
import { type RowRange, type RowSize, rangeAt, roomOf, rowsIn } from "./row-window.ts";

type Row = SelectionRow<WorkspaceId>;

/** The most of the window's height the rows take (`max-block-size` in rail-view.module.css). */
const SHARE = 0.45;

/** Keep a small buffer from the start. Adding a second batch on a timer stalls a later frame. */
const BEYOND = 2;

/** A row's size until one is measured, as island.module.css sets it. */
const sizeNow = (): RowSize =>
	matchMedia("(width >= 48rem)").matches ? { height: 34, gap: 1 } : { height: 36, gap: 0 };

type View = { readonly range: RowRange; readonly size: RowSize };

/** What a just opened group shows, without reading the layout. */
function firstView(): View {
	const size = sizeNow();
	return { range: rangeAt(0, innerHeight * SHARE, size, BEYOND), size };
}

/** What `list` shows now. */
function viewOf(list: HTMLElement, last: View): View {
	const size = measured(list) ?? last.size;
	const room = Math.max(list.clientHeight, innerHeight * SHARE);
	const range = rangeAt(list.scrollTop, room, size, BEYOND);
	return same(last, { range, size }) ? last : { range, size };
}

/** A row's size, from the first two, which are always there. Nothing while the rail is hidden. */
function measured(list: HTMLElement): RowSize | undefined {
	const first = list.querySelector("[data-coding-item]");
	const second = first?.nextElementSibling;
	if (!first || !second?.matches("[data-coding-item]")) return undefined;
	const { height, bottom } = first.getBoundingClientRect();
	return height === 0 ? undefined : { height, gap: Math.max(0, second.getBoundingClientRect().top - bottom) };
}

function same(a: View, b: View): boolean {
	return (
		a.range.first === b.range.first &&
		a.range.end === b.range.end &&
		Math.abs(a.size.height - b.size.height) < 0.1 &&
		Math.abs(a.size.gap - b.size.gap) < 0.1
	);
}

/** The list of `rows`, each drawn by `children`, which has to stay the same function; `more` is its last item. */
export function InactiveRows({
	label,
	rows,
	more,
	children,
}: {
	readonly label: string;
	readonly rows: readonly Row[];
	readonly more: ReactNode;
	readonly children: (row: Row) => ReactNode;
}) {
	const list = useRef<HTMLElement>(null);
	const firstRow = rows[0]?.row;
	const [view, setView] = useState(firstView);
	// The row last pressed or focused stays in the page, or its focus, its open menu or its dialog would go with it.
	const [held, setHeld] = useState<WorkspaceId>();
	const look = useCallback(() => {
		const element = list.current;
		if (element !== null) setView((last) => viewOf(element, last));
	}, []);
	useEffect(() => {
		const element = list.current;
		if (element === null) return;
		// Not React's: the Archive button of session-archive.tsx is in a row's element, but not below it in React.
		const press = ({ target }: PointerEvent) => {
			const item = target instanceof Element ? target.closest<HTMLElement>("[data-coding-item]") : null;
			if (item !== null) setHeld(item.dataset.codingItem as WorkspaceId);
		};
		// Measure a row, not the container whose height changes on every frame of the animation.
		const first = firstRow === undefined ? null : element.querySelector("[data-coding-item]");
		const observer = new ResizeObserver(look);
		if (first) observer.observe(first);
		element.addEventListener("scroll", look, { passive: true });
		element.addEventListener("pointerdown", press);
		window.addEventListener("resize", look);
		return () => {
			observer.disconnect();
			element.removeEventListener("scroll", look);
			element.removeEventListener("pointerdown", press);
			window.removeEventListener("resize", look);
		};
	}, [look, firstRow]);

	const heldAt = held === undefined ? -1 : rows.findIndex(({ row }) => row === held);
	const size = rows.length + (more ? 1 : 0);
	let before = -1;
	return (
		<SideNavigation.Root
			aria-label={label}
			data-island-inactive-rows=""
			ref={list}
			style={{ "--rail-depth": 1 } as CSSProperties}
		>
			<SideNavigation.List>
				{rowsIn(rows.length, view.range, heldAt).map((at) => {
					const row = rows[at]!;
					const left = at - before - 1;
					before = at;
					return (
						<Fragment key={row.row}>
							{left === 0 ? null : <li aria-hidden style={{ blockSize: roomOf(left, view.size) }} />}
							<Item at={at + 1} hold={setHeld} of={size} row={row}>
								{children}
							</Item>
						</Fragment>
					);
				})}
				{more}
			</SideNavigation.List>
		</SideNavigation.Root>
	);
}

/** One row, which says its place in the whole list. */
const Item = memo(function Item({
	row,
	at,
	of,
	hold,
	children,
}: {
	readonly row: Row;
	readonly at: number;
	readonly of: number;
	readonly hold: (row: WorkspaceId) => void;
	readonly children: (row: Row) => ReactNode;
}) {
	return (
		<SideNavigation.Item
			aria-posinset={at}
			aria-setsize={of}
			data-coding-item={row.row}
			data-coding-item-of="session"
			// Also the focus in the row's menu and dialogs, which React has below the row.
			onFocus={() => hold(row.row)}
		>
			{children(row)}
		</SideNavigation.Item>
	);
});

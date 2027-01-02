// The rail's list slides, whatever changed it: a group that comes or goes, a session that moves, arrives or leaves.
// Nothing here knows the parts of the list. After each change it compares where every line is with where it was, and
// lets each start from there. A session that left one group for another slides across, found again by its id.
// A branch the person folds is tree-motion.ts's own: it also cuts the rows off at the moving edge.

import { type RefObject, useEffect } from "react";
import { treeMoves } from "./tree-motion.ts";

const MOVE = { duration: 280, easing: "cubic-bezier(0.22, 1, 0.36, 1)" } as const;

/** While the rail first fills, each level as it is read, nothing slides. */
const FILLS = 1000;

/** `y`: where a line lies in the list. */
type Line = { readonly y: number; readonly height: number; readonly id: string | undefined };

type Slide = { readonly animation: Animation; readonly from: number };

/** The smallest parts of the list that hold no row of their own: a row's line, a group's label, a note. */
function* linesIn(element: Element): Generator<HTMLElement> {
	if (!(element instanceof HTMLElement) || element.inert) return;
	if (element.querySelector("li") !== null || (element.matches("li") && element.childElementCount > 0)) {
		for (const child of element.children) yield* linesIn(child);
	} else if (element.offsetHeight > 0) yield element;
}

/** How far `element` lies below `list`. Unlike its box on the screen this leaves out what moves it now. */
function offsetIn(element: HTMLElement, list: HTMLElement): number {
	let y = 0;
	let at: Element | null = element;
	while (at instanceof HTMLElement && at !== list && list.contains(at)) {
		y += at.offsetTop;
		at = at.offsetParent;
	}
	return at === list ? y : y - list.offsetTop;
}

/** The row `line` starts, if any. A project's line sticks to the top, its row does not. */
function rowOf(line: HTMLElement): HTMLElement | undefined {
	const row = line.parentElement;
	return row?.matches("li") && row.firstElementChild === line ? row : undefined;
}

const idOf = (row: HTMLElement | undefined) => row?.dataset.codingItem ?? row?.dataset.codingPinnedItem;

function scrollerOf(element: HTMLElement): HTMLElement | undefined {
	for (let at = element.parentElement; at !== null; at = at.parentElement)
		if (/auto|scroll/.test(getComputedStyle(at).overflowY)) return at;
	return undefined;
}

/** Slides the lines of `list` from now on. Answers how to stop. */
export function moveLines(list: HTMLElement): () => void {
	let lines = new Map<HTMLElement, Line>();
	const slides = new Map<HTMLElement, Slide>();
	const scroller = scrollerOf(list);
	/** Where the list was scrolled in the last frame. One that gets shorter may scroll by itself. */
	let scrolled = scroller?.scrollTop ?? 0;
	let filled: number | undefined;
	let changed = false;

	/** How far `line` is from its place now. */
	const offset = (line: HTMLElement) => {
		const slide = slides.get(line);
		return slide === undefined ? 0 : slide.from * (1 - (slide.animation.effect?.getComputedTiming().progress ?? 1));
	};
	const run = (line: HTMLElement, from: number, frames: Keyframe[]) => {
		slides.get(line)?.animation.cancel();
		const animation = line.animate(frames, MOVE);
		slides.set(line, { animation, from });
		const done = () => {
			if (slides.get(line)?.animation === animation) slides.delete(line);
		};
		animation.finished.then(done, () => {});
	};

	const look = () => {
		const now = new Map<HTMLElement, Line>();
		const stuck = new Set<HTMLElement>();
		for (const line of linesIn(list)) {
			const row = rowOf(line);
			const own = offsetIn(line, list);
			const y = row === undefined ? own : offsetIn(row, list);
			if (getComputedStyle(line).position === "sticky" && own - y > 1) stuck.add(line);
			now.set(line, { y, height: line.offsetHeight, id: idOf(row) });
		}
		const before = lines;
		const scroll = scroller?.scrollTop ?? 0;
		const scrolledBefore = scrolled;
		lines = now;
		scrolled = scroll;
		const moves = changed && filled !== undefined && performance.now() - filled > FILLS;
		changed = false;
		if (now.size > 0) filled ??= performance.now();
		if (!moves || before.size === 0 || treeMoves() || matchMedia("(prefers-reduced-motion: reduce)").matches) return;

		const gone = new Map<string, HTMLElement>();
		for (const [line, { id }] of before) if (id !== undefined && !now.has(line)) gone.set(id, line);
		const top = scroll - list.offsetTop;
		const room = scroller?.clientHeight ?? innerHeight;
		const starts: (() => void)[] = [];
		for (const [line, { y, height, id }] of now) {
			if (stuck.has(line)) continue;
			const old = before.has(line) ? line : id === undefined ? undefined : gone.get(id);
			const was = old === undefined ? undefined : before.get(old);
			const shown = (at: number) => at + height > top && at < top + room;
			if (old === undefined || was === undefined) {
				if (shown(y))
					starts.push(() => run(line, 0, [{ opacity: 0 }, { opacity: 0, offset: 0.3 }, { opacity: 1 }]));
				continue;
			}
			const shift = was.y - scrolledBefore - (y - scroll);
			if (Math.abs(shift) < 1 && old === line) continue;
			const from = shift + offset(old);
			if (Math.abs(from) < 1 || !(shown(y) || shown(y + from))) continue;
			starts.push(() => run(line, from, [{ translate: `0 ${from}px` }, { translate: "0 0" }]));
		}
		// Everything is measured before the first line moves, or each would have the list laid out again.
		for (const start of starts) start();
	};

	// Called once the list is laid out and before it is painted, also where its size stays.
	const laidOut = new ResizeObserver(look);
	const edits = new MutationObserver(() => {
		changed = true;
		laidOut.unobserve(list);
		laidOut.observe(list);
	});
	const onScroll = () => {
		scrolled = scroller?.scrollTop ?? 0;
	};
	laidOut.observe(list);
	edits.observe(list, { childList: true, subtree: true });
	scroller?.addEventListener("scroll", onScroll, { passive: true });
	return () => {
		laidOut.disconnect();
		edits.disconnect();
		scroller?.removeEventListener("scroll", onScroll);
		for (const { animation } of slides.values()) animation.cancel();
	};
}

export function useListMotion(list: RefObject<HTMLElement | null>): void {
	useEffect(() => (list.current === null ? undefined : moveLines(list.current)), [list]);
}

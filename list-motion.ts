// The rail's list slides, whatever changed it: a group that comes or goes, a project that folds, a session that moves,
// arrives or leaves. Nothing here knows the parts of the list. After each change it compares where every line is with
// where it was, and lets each start from there. A session that left one group for another slides across, found again by
// its id. What is new comes out from under the line below it, and what is gone goes back under it.

import { type RefObject, useEffect } from "react";

const MOVE = { duration: 280, easing: "cubic-bezier(0.22, 1, 0.36, 1)" } as const;

/** While the rail first fills, each level as it is read, nothing slides. */
const FILLS = 1000;

/** A line as laid out. `y`: where it lies in the list. */
type Line = {
	readonly y: number;
	readonly height: number;
	readonly id: string | undefined;
	/** A project's line sticks at `inset` from the top, until the end of its rows at `end`. */
	readonly sticks: { readonly inset: number; readonly end: number } | undefined;
};

/** All lines in their order, and what it takes to say where they show: `start`, where the list lies in its scroller. */
type Layout = { readonly lines: ReadonlyMap<HTMLElement, Line>; readonly start: number };

type Slide = { readonly animation: Animation; readonly from: number };

/** Rows React took away, back in the page until they are out of sight. `y`: where their first line lay. */
type Leaving = { readonly first: HTMLElement; readonly y: number; readonly rows: ReadonlyMap<string, HTMLElement> };

/**
 * The smallest parts of the list that hold no row of their own: a row's line, a group's label, a note. What held rows
 * once is in `groups` and stays apart, or a folded group would count as one line.
 */
function* linesIn(element: Element, groups: WeakSet<Element>): Generator<HTMLElement> {
	if (!(element instanceof HTMLElement) || element.inert) return;
	if (
		groups.has(element) ||
		element.querySelector("li") !== null ||
		(element.matches("li") && element.childElementCount > 0)
	) {
		groups.add(element);
		for (const child of element.children) yield* linesIn(child, groups);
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

function lineOf(line: HTMLElement, list: HTMLElement): Line {
	const parent = line.parentElement;
	const row = parent?.matches("li") && parent.firstElementChild === line ? parent : undefined;
	const style = getComputedStyle(line);
	const y = offsetIn(row ?? line, list);
	return {
		y,
		height: line.offsetHeight,
		id: row?.dataset.codingItem ?? row?.dataset.codingPinnedItem,
		sticks:
			row !== undefined && style.position === "sticky"
				? { inset: Number.parseFloat(style.top) || 0, end: y + row.offsetHeight }
				: undefined,
	};
}

/** How far below its scroller's top `line` shows while that is scrolled to `scroll`. */
function placeOf({ y, height, sticks }: Line, start: number, scroll: number): number {
	const place = start + y - scroll;
	return sticks === undefined || place >= sticks.inset
		? place
		: Math.max(place, Math.min(sticks.inset, start + sticks.end - height - scroll));
}

function scrollerOf(element: HTMLElement): HTMLElement | undefined {
	for (let at = element.parentElement; at !== null; at = at.parentElement)
		if (/auto|scroll/.test(getComputedStyle(at).overflowY)) return at;
	return undefined;
}

/** The topmost element above `element`, itself taken from the page. */
function rootOf(element: HTMLElement): HTMLElement {
	let at = element;
	while (at.parentElement !== null) at = at.parentElement;
	return at;
}

/** Slides the lines of `list` from now on. Answers how to stop. */
export function moveLines(list: HTMLElement): () => void {
	const scroller = scrollerOf(list);
	// Rows that leave are placed in the list, and have to scroll with it.
	list.style.position = "relative";
	let before: Layout = { lines: new Map(), start: 0 };
	const slides = new Map<HTMLElement, Slide>();
	const leaving = new Map<HTMLElement, Leaving>();
	/** Where the list was scrolled in the last frame. One that gets shorter may scroll by itself. */
	let scrolled = scroller?.scrollTop ?? 0;
	let filled: number | undefined;
	let changed = false;
	const groups = new WeakSet<Element>();
	/** What came into the page since the last look. */
	const added = new Set<Node>();
	/** What was taken from the page since the last look, and from where. */
	const taken = new Map<Node, HTMLElement>();

	const layout = (): Layout => ({
		lines: new Map([...linesIn(list, groups)].map((line) => [line, lineOf(line, list)])),
		start:
			scroller === undefined
				? list.getBoundingClientRect().top
				: list.getBoundingClientRect().top - scroller.getBoundingClientRect().top + scroller.scrollTop,
	});
	/** How far `line` is from its place now. */
	const offset = (line: HTMLElement) => {
		const slide = slides.get(line);
		return slide === undefined ? 0 : slide.from * (1 - (slide.animation.effect?.getComputedTiming().progress ?? 1));
	};
	const run = (line: HTMLElement, from: number, frames: Keyframe[]): Animation => {
		slides.get(line)?.animation.cancel();
		const animation = line.animate(frames, MOVE);
		slides.set(line, { animation, from });
		const done = () => {
			if (slides.get(line)?.animation === animation) slides.delete(line);
		};
		animation.finished.then(done, () => {});
		return animation;
	};
	const drop = (root: HTMLElement) => {
		leaving.delete(root);
		root.remove();
	};
	/** Keeps leaving rows where they were while the list around them has a new layout. */
	const hold = (root: HTMLElement, { first, y }: Leaving) => {
		root.style.top = `${Number.parseFloat(root.style.top) + y - offsetIn(first, list)}px`;
	};
	/** Puts `root` back into `parent`, over its old place and without taking room. */
	const putBack = (root: HTMLElement, parent: HTMLElement, rows: Leaving) => {
		root.inert = true;
		Object.assign(root.style, { position: "absolute", top: "0px", left: "0px", width: `${parent.clientWidth}px` });
		parent.append(root);
		root.style.left = `${parent.getBoundingClientRect().left - root.getBoundingClientRect().left}px`;
		leaving.set(root, rows);
		hold(root, rows);
	};

	const look = () => {
		const was = before;
		const scrolledBefore = scrolled;
		const now = layout();
		const scroll = scroller?.scrollTop ?? 0;
		const parents = new Map(taken);
		const fresh = new Set(added);
		const moves = changed && filled !== undefined && performance.now() - filled > FILLS;
		before = now;
		scrolled = scroll;
		changed = false;
		taken.clear();
		added.clear();
		if (now.lines.size > 0) filled ??= performance.now();
		for (const [root, rows] of leaving) {
			if (root.isConnected) hold(root, rows);
			else leaving.delete(root);
		}
		if (!moves || was.lines.size === 0 || matchMedia("(prefers-reduced-motion: reduce)").matches) return;

		const room = scroller?.clientHeight ?? innerHeight;
		const shows = (place: number, height: number) => place + height > 0 && place < room;
		const placeNow = (line: Line) => placeOf(line, now.start, scroll);
		const placeBefore = (line: Line) => placeOf(line, was.start, scrolledBefore);

		const gone = new Map<string, HTMLElement>();
		for (const [line, { id }] of was.lines) if (id !== undefined && !now.lines.has(line)) gone.set(id, line);
		/** The line of each row that another group took, and its new one there. */
		const crossed = new Map<HTMLElement, HTMLElement>();
		/** How far each line that stays starts from its place. */
		const starts = new Map<HTMLElement, number>();
		const arrives: HTMLElement[] = [];
		for (const [line, at] of now.lines) {
			const old = was.lines.has(line) ? line : at.id === undefined ? undefined : gone.get(at.id);
			const from = old === undefined ? undefined : was.lines.get(old);
			if (old === undefined || from === undefined) {
				let isNew = false;
				for (let up: Element | null = line; up !== null && up !== list; up = up.parentElement) {
					if (fresh.has(up)) isNew = true;
					// It was there all along, as a part of what counted as one line until rows came into it.
					const whole = was.lines.get(up as HTMLElement);
					if (isNew || whole === undefined) continue;
					const inside = at.y - offsetIn(up as HTMLElement, list);
					starts.set(line, placeBefore(whole) + inside - placeNow(at) + offset(up as HTMLElement));
				}
				if (isNew) arrives.push(line);
			} else {
				if (old !== line) crossed.set(old, line);
				starts.set(line, placeBefore(from) - placeNow(at) + offset(old));
			}
		}

		/** The top of what follows each line of `lines`: where that is at the start and where it ends. */
		const edgesOf = ({ lines }: Layout) => {
			const bottom = (layout: Layout, at: number) =>
				layout.start - at + Math.max(0, ...[...layout.lines.values()].map(({ y, height }) => y + height));
			let edge = { from: bottom(was, scrolledBefore), to: bottom(now, scroll) };
			const edges = new Map<HTMLElement, typeof edge>();
			for (const line of [...lines.keys()].reverse()) {
				edges.set(line, edge);
				const stays = crossed.get(line) ?? line;
				const at = now.lines.get(stays);
				const start = starts.get(stays);
				if (at === undefined || start === undefined) continue;
				// One that goes down to another group covers nothing up here.
				if (stays !== line && start < 0) continue;
				const to = placeNow(at);
				edge = { from: to + start, to };
			}
			return edges;
		};
		/**
		 * Cuts a line that ends at `bottom` off at `edge`. An edge further down gives less than nothing, which cuts
		 * nothing, and has to stay so: the cut then starts only as the edge arrives.
		 */
		const cut = (bottom: number, edge: number) => `inset(0 0 ${bottom - edge}px 0)`;

		const plays: (() => void)[] = [];
		for (const [line, from] of starts) {
			const at = now.lines.get(line)!;
			const place = placeNow(at);
			// One already on its way there goes on.
			const old = was.lines.get(line);
			if (old !== undefined && Math.abs(placeBefore(old) - place) < 1) continue;
			if (Math.abs(from) < 1 || !(shows(place, at.height) || shows(place + from, at.height))) continue;
			plays.push(() => run(line, from, [{ translate: `0 ${from}px` }, { translate: "0 0" }]));
		}

		const below = edgesOf(now);
		for (const line of arrives) {
			const at = now.lines.get(line)!;
			const place = placeNow(at);
			if (!shows(place, at.height)) continue;
			const edge = below.get(line)!;
			// Folded and opened again before it was out of sight.
			let opacity = "0";
			for (const { rows } of leaving.values()) {
				const same = at.id === undefined ? undefined : rows.get(at.id);
				if (same === undefined) continue;
				opacity = getComputedStyle(same).opacity;
				plays.push(() => {
					same.style.visibility = "hidden";
				});
			}
			const bottom = place + at.height;
			plays.push(() =>
				run(line, 0, [
					{ opacity, clipPath: cut(bottom, edge.from) },
					{ opacity: 1, clipPath: cut(bottom, edge.to) },
				]),
			);
		}

		const belowBefore = edgesOf(was);
		const leaves = new Map<HTMLElement, { readonly line: HTMLElement; readonly frames: Keyframe[] }[]>();
		for (const [line, at] of was.lines) {
			if (now.lines.has(line)) continue;
			if (line.isConnected) {
				// Its parts are lines of their own now.
				slides.get(line)?.animation.cancel();
				slides.delete(line);
				continue;
			}
			const root = rootOf(line);
			const shift = offset(line);
			const place = placeBefore(at) + shift;
			if (crossed.has(line) || !parents.has(root) || !shows(place, at.height)) {
				line.style.visibility = "hidden";
				continue;
			}
			const edge = belowBefore.get(line)!;
			const bottom = place + at.height;
			const translate = `0 ${shift}px`;
			const frames = [
				{ opacity: getComputedStyle(line).opacity || 1, translate, clipPath: cut(bottom, edge.from) },
				{ opacity: 0, translate, clipPath: cut(bottom, edge.to) },
			];
			const lines = leaves.get(root);
			if (lines === undefined) leaves.set(root, [{ line, frames }]);
			else lines.push({ line, frames });
		}
		// Everything is measured before the first line moves, or each would have the list laid out again.
		for (const play of plays) play();
		for (const [root, lines] of leaves) {
			const parent = parents.get(root)!;
			if (root.isConnected || !list.contains(parent)) continue;
			const first = lines[0]!.line;
			const at = was.lines.get(first)!;
			const rows = new Map<string, HTMLElement>();
			for (const { line } of lines) {
				const id = was.lines.get(line)?.id;
				if (id !== undefined) rows.set(id, line);
			}
			putBack(root, parent, { first, y: placeBefore(at) - now.start + scroll, rows });
			const animations = lines.map(({ line, frames }) => run(line, 0, frames));
			void Promise.allSettled(animations.map(({ finished }) => finished)).then(() => drop(root));
		}
	};

	// Called once the list is laid out and before it is painted, also where its size stays.
	const laidOut = new ResizeObserver(look);
	const edits = new MutationObserver((records) => {
		let real = false;
		for (const { target, addedNodes, removedNodes } of records) {
			// Rows that leave are put back and dropped here, which changes nothing of the list.
			for (const node of addedNodes) {
				if (node instanceof HTMLElement && node.inert) continue;
				real = true;
				added.add(node);
			}
			for (const node of removedNodes) {
				if (node instanceof HTMLElement && node.inert) continue;
				real = true;
				if (target instanceof HTMLElement) taken.set(node, target);
			}
		}
		if (!real) return;
		changed = true;
		laidOut.unobserve(list);
		laidOut.observe(list);
	});
	const onScroll = () => {
		// A list that just got shorter scrolled by itself, and the next look asks where it was before that.
		if (!changed) scrolled = scroller?.scrollTop ?? 0;
	};
	laidOut.observe(list);
	edits.observe(list, { childList: true, subtree: true });
	scroller?.addEventListener("scroll", onScroll, { passive: true });
	return () => {
		laidOut.disconnect();
		edits.disconnect();
		scroller?.removeEventListener("scroll", onScroll);
		for (const { animation } of slides.values()) animation.cancel();
		for (const root of leaving.keys()) drop(root);
		list.style.position = "";
	};
}

export function useListMotion(list: RefObject<HTMLElement | null>): void {
	useEffect(() => (list.current === null ? undefined : moveLines(list.current)), [list]);
}

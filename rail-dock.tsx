// The foot of the rail, with its two groups: Inactive and Archive (rail-view.tsx). One is open at a time, and its rows
// grow and shrink, so the lines above them rise and sink. Nothing is laid out for that while it moves: the foot has its
// new height at once, and transforms bring its parts there from where they stood. Both groups take their rows away the
// moment they fold (Archive is Roam's own), so a copy of the few rows in sight goes down in their place.

import { type MouseEvent, type ReactNode, useEffect, useRef } from "react";
import styles from "./rail-view.module.css";

const FOLDS = "[data-coding-archive-fold], [data-island-inactive-fold]";
const GROUPS = "[data-coding-archive], [data-island-inactive]";
const COPY = "[data-island-leaving]";
const ROWS = `:is([data-island-inactive-rows], [data-coding-archived]):not(${COPY})`;

/** One timing for both, so that as one group takes over from the other the foot goes straight to its new height. */
const MOVE = { duration: 280, easing: "cubic-bezier(0.22, 1, 0.36, 1)" };

const still = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const heightOf = (element: Element) => element.getBoundingClientRect().height;
const rowsOf = (group: Element) => group.querySelector<HTMLElement>(ROWS);

/** The first of `items`, which lie one below the other, whose end is past `y`. */
function firstPast(items: HTMLCollection, y: number): number {
	let low = 0;
	let high = items.length;
	while (low < high) {
		const middle = (low + high) >> 1;
		if ((items[middle]?.getBoundingClientRect().bottom ?? 0) > y) high = middle;
		else low = middle + 1;
	}
	return low;
}

/** A copy of `rows` as they show now, without the rows scrolled out of sight. */
function copyOf(rows: HTMLElement): HTMLElement {
	const copy = rows.cloneNode(false) as HTMLElement;
	copy.dataset.islandLeaving = "";
	copy.inert = true;
	copy.style.blockSize = `${heightOf(rows)}px`;
	const list = rows.firstElementChild;
	if (list instanceof HTMLElement) {
		// Measured from the list, which may be on its way itself.
		const { top, width } = list.getBoundingClientRect();
		const start = top + rows.scrollTop;
		const end = start + rows.clientHeight;
		const shown = list.cloneNode(false) as HTMLElement;
		shown.style.inlineSize = `${width}px`;
		for (let at = firstPast(list.children, start); at < list.children.length; at++) {
			const item = list.children[at] as Element;
			const itemTop = item.getBoundingClientRect().top;
			if (itemTop >= end) break;
			if (shown.childElementCount === 0) shown.style.marginBlockStart = `${itemTop - start}px`;
			shown.append(item.cloneNode(true));
		}
		copy.append(shown);
	}
	for (const element of [copy, ...copy.querySelectorAll("[id]")]) element.removeAttribute("id");
	return copy;
}

/** What scrolls the rail: the sidebar on a desktop, a box in the drawer on a phone. */
function scrollerOf(element: HTMLElement): HTMLElement | undefined {
	for (let at = element.parentElement; at !== null; at = at.parentElement)
		if (/auto|scroll/.test(getComputedStyle(at).overflowY)) return at;
	return undefined;
}

/** The height a group's rows show at, on its way `from` … `to`. */
type Height = { readonly from: number; readonly to: number };

/** Moves the foot `dock` from one height to the next. */
class Mover {
	private readonly dock: HTMLElement;
	/** Calls once the rows are in or out and laid out, before the frame is painted: measuring then costs nothing. */
	private readonly laidOut = new ResizeObserver(() => this.settle());
	/** The groups pressed whose rows are not in or out yet. Archive's may come later, once they are read. */
	private readonly pressed = new Map<Element, "opens" | "folds">();
	private heights = new Map<Element, Height>();
	private readonly copies = new Map<Element, HTMLElement>();
	private animations: Animation[] = [];
	/** The one of `animations` that always runs. */
	private clock: Animation | undefined;
	private readonly clipped = new Set<HTMLElement>();
	private scroller: HTMLElement | undefined;
	/** Where the person left the rail scrolled, read at the press: folding may leave less to scroll. */
	private scrolled: number | undefined;
	/** Where they left it before the foot took the list along, and where that left it. Opened again, it goes back. */
	private taken: { readonly from: number; readonly at: number } | undefined;
	/** While the foot takes the list along: scrolls it to where that ends. */
	private follow: (() => void) | undefined;
	private frame = 0;

	constructor(dock: HTMLElement) {
		this.dock = dock;
	}

	/** `group`'s line was pressed. Its rows are still as they were. */
	press(group: Element, way: "opens" | "folds"): void {
		if (still()) {
			this.stop();
			return;
		}
		const rows = rowsOf(group);
		if (way === "folds" && rows === null) {
			this.pressed.delete(group);
			return;
		}
		if (!this.heights.has(group)) {
			const height = rows === null ? 0 : heightOf(rows);
			this.heights.set(group, { from: height, to: height });
		}
		if (rows !== null && way === "folds") {
			this.copies.get(group)?.remove();
			this.copies.set(group, copyOf(rows));
		}
		this.pressed.set(group, way);
		this.scroller ??= scrollerOf(this.dock);
		this.scrolled = this.place();
		// Anew, so that it calls in this frame even if the size stays.
		this.laidOut.unobserve(group);
		this.laidOut.observe(group);
	}

	/** Ends the move where it goes. */
	stop(): void {
		this.clear();
		for (const copy of this.copies.values()) copy.remove();
		this.copies.clear();
		this.pressed.clear();
		this.heights.clear();
		this.laidOut.disconnect();
		this.scrolled = undefined;
	}

	private clear(): void {
		cancelAnimationFrame(this.frame);
		for (const animation of this.animations) animation.cancel();
		this.animations = [];
		this.clock = undefined;
		for (const rows of this.clipped) rows.style.overflow = "";
		this.clipped.clear();
		this.follow = undefined;
		this.dock.style.marginBlockStart = "";
	}

	/** Where the person left the rail scrolled. */
	private place(): number | undefined {
		const at = this.scroller?.scrollTop;
		return at !== undefined && this.taken !== undefined && Math.abs(at - this.taken.at) <= 1 ? this.taken.from : at;
	}

	/** How much of the move is done, eased. */
	private done(): number {
		return this.clock?.effect?.getComputedTiming().progress ?? 1;
	}

	private settle(): void {
		const done = this.done();
		const heights = new Map<Element, Height>();
		let moves = false;
		for (const group of this.dock.querySelectorAll(GROUPS)) {
			const rows = rowsOf(group);
			const to = rows === null ? 0 : heightOf(rows);
			const way = this.pressed.get(group);
			const old = this.heights.get(group);
			const from = old === undefined ? to : old.from + (old.to - old.from) * done;
			if (way === "folds" || (way === "opens" && rows !== null)) {
				this.pressed.delete(group);
				moves = true;
			} else if (this.clock !== undefined && old !== undefined && Math.abs(to - old.to) > 0.5) moves = true;
			heights.set(group, { from, to });
		}
		if (moves) this.move(heights);
	}

	private move(heights: Map<Element, Height>): void {
		const place = this.scrolled ?? this.place();
		this.scrolled = undefined;
		this.clear();
		this.heights = heights;
		const { dock, scroller } = this;
		// All is measured before the first change, or each measure would lay the rail out again.
		const whole = heightOf(dock);
		const end = scroller === undefined ? 0 : scroller.scrollHeight - scroller.clientHeight;
		for (const group of heights.keys()) {
			const rows = rowsOf(group);
			if (rows !== null && rows.scrollHeight <= rows.clientHeight) this.clipped.add(rows);
		}
		// Pushed down, rows that fit would show a scrollbar for as long.
		for (const rows of this.clipped) rows.style.overflow = "clip";
		/** How far down what stands above the group starts, from where it ends. */
		let down = 0;
		for (const [group, { from, to }] of [...heights].reverse()) {
			const own = to - from;
			this.slide(group, down, 0);
			const rows = rowsOf(group);
			let copy = this.copies.get(group);
			if (copy !== undefined && rows !== null) {
				copy.remove();
				this.copies.delete(group);
				copy = undefined;
			}
			if (own !== 0) {
				this.slide(group.firstElementChild, own, 0);
				if (rows !== null) this.slide(rows.firstElementChild, own, 0);
				else if (copy !== undefined) {
					if (!copy.isConnected) group.append(copy);
					const height = Number.parseFloat(copy.style.blockSize);
					this.slide(copy.firstElementChild, height + own, height);
				}
			}
			down += own;
		}
		this.slide(dock, down, 0, "::before");
		const fill = [{ transform: `scaleY(${(whole - down) / whole})` }, { transform: "scaleY(1)" }];
		this.clock = dock.animate(fill, { ...MOVE, pseudoElement: "::after" });
		this.clock.onfinish = () => this.end();
		this.animations.push(this.clock);
		if (scroller !== undefined && place !== undefined) this.take(scroller, place, end, -down);
	}

	private slide(element: Element | null, from: number, to: number, pseudoElement?: string): void {
		if (element === null || from === to) return;
		const frames = [{ transform: `translateY(${from}px)` }, { transform: `translateY(${to}px)` }];
		this.animations.push(element.animate(frames, pseudoElement === undefined ? MOVE : { ...MOVE, pseudoElement }));
	}

	/**
	 * The rail can be scrolled to `end` once the move is over, and `more` further as it starts. A list left near its end,
	 * at `place`, goes down with a folding foot and up with an opening one. The foot has its new height already, so the
	 * room that is still to go is kept above it until then.
	 */
	private take(scroller: HTMLElement, place: number, end: number, more: number): void {
		const goal = () => Math.min(place, end + more * (1 - this.done()));
		const last = Math.min(place, end);
		const room = Math.min(place, end + more) - last;
		if (Math.abs(room) <= 1) return;
		if (room > 0) this.dock.style.marginBlockStart = `${room}px`;
		const go = (top: number) => {
			scroller.scrollTop = top;
			this.taken = { from: place, at: scroller.scrollTop };
		};
		go(goal());
		this.follow = () => go(last);
		const step = () => {
			// The person scrolls.
			if (Math.abs(scroller.scrollTop - (this.taken?.at ?? 0)) > 1) {
				this.follow = undefined;
				return;
			}
			go(goal());
			this.frame = requestAnimationFrame(step);
		};
		this.frame = requestAnimationFrame(step);
	}

	private end(): void {
		// A group whose rows are still to come starts from where it is now.
		const waiting = [...this.pressed];
		const follow = this.follow;
		this.stop();
		follow?.();
		for (const [group, way] of waiting) {
			this.pressed.set(group, way);
			this.heights.set(group, { from: 0, to: 0 });
			this.laidOut.observe(group);
		}
	}
}

export function RailDock({ inactiveOpen, children }: { readonly inactiveOpen: boolean; readonly children: ReactNode }) {
	const dock = useRef<HTMLDivElement>(null);
	const mover = useRef<Mover>(undefined);

	useEffect(() => {
		if (dock.current === null) return;
		const made = new Mover(dock.current);
		mover.current = made;
		return () => made.stop();
	}, []);

	// Both may have been left open before only one could be.
	useEffect(() => {
		if (inactiveOpen)
			dock.current?.querySelector<HTMLElement>('[data-coding-archive-fold][aria-expanded="true"]')?.click();
	}, [inactiveOpen]);

	const onClickCapture = ({ target, currentTarget }: MouseEvent<HTMLDivElement>) => {
		const line = target instanceof Element ? target.closest(FOLDS) : null;
		const group = line?.closest(GROUPS);
		if (!line || !group) return;
		if (line.getAttribute("aria-expanded") === "true") {
			mover.current?.press(group, "folds");
			return;
		}
		for (const other of currentTarget.querySelectorAll<HTMLElement>(FOLDS))
			if (other !== line && other.getAttribute("aria-expanded") === "true") other.click();
		mover.current?.press(group, "opens");
	};

	return (
		<div className={styles.dock} data-island-rail-dock="" onClickCapture={onClickCapture} ref={dock}>
			{children}
		</div>
	);
}

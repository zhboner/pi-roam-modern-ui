// Keeps the reader's place as a side pane opens or closes. Roam then moves the chat's pane to another parent, and an
// element that moves loses its scroll position. Closing also goes back in the history, which puts the list where it was
// before the pane opened, not where the reader is now. So this notes the place at every scroll, puts it back as soon as
// a pane has moved, and holds it there for a moment against that restore.

import { useEffect } from "react";

/** How long a place is held after a move. Roam's own restore comes within a few frames. */
const HOLD_MS = 600;

/** Within this many pixels of its end a list is at its end, as Roam's transcript has it. */
const AT_END = 4;

/** What the reader does to scroll by themselves. It ends the hold. */
const PERSON = ["wheel", "touchstart", "pointerdown", "keydown"] as const;

type Place = {
	readonly pane: Element;
	/** The pane's parent as the place was noted: another one now means the pane has moved. */
	readonly parent: Element | null;
	readonly top: number;
	readonly left: number;
	/** A transcript's place: its end, or its first visible row and how far that stands from its top. */
	readonly end: boolean;
	readonly row?: { readonly element: HTMLElement; readonly offset: number };
};

export function ScrollKeep() {
	useEffect(() => {
		const places = new Map<HTMLElement, Place>();
		const holds = new Map<HTMLElement, () => void>();

		const onScroll = (event: Event) => {
			const scroller = event.target;
			if (!(scroller instanceof HTMLElement)) return;
			const pane = scroller.closest("[data-pane-element]");
			if (pane === null) return;
			if (!places.has(scroller)) for (const other of places.keys()) if (!other.isConnected) places.delete(other);
			places.set(scroller, placeOf(scroller, pane));
		};

		const onChange = () => {
			for (const [scroller, place] of places) {
				if (!scroller.isConnected) {
					places.delete(scroller);
					continue;
				}
				if (place.pane.parentElement === place.parent) continue;
				places.set(scroller, { ...place, parent: place.pane.parentElement });
				holds.get(scroller)?.();
				holds.set(
					scroller,
					hold(scroller, place, () => holds.delete(scroller)),
				);
			}
		};

		const observer = new MutationObserver(onChange);
		observer.observe(document.body, { childList: true, subtree: true });
		document.addEventListener("scroll", onScroll, { capture: true, passive: true });
		return () => {
			observer.disconnect();
			document.removeEventListener("scroll", onScroll, { capture: true });
			for (const stop of [...holds.values()]) stop();
		};
	}, []);
	return null;
}

function placeOf(scroller: HTMLElement, pane: Element): Place {
	const place = { pane, parent: pane.parentElement, top: scroller.scrollTop, left: scroller.scrollLeft, end: false };
	if (!scroller.hasAttribute("data-transcript-scroller")) return place;
	// An older Safari stands the list on its end, where 0 is the end.
	const end = scroller.dataset.reversed === undefined ? scroller.scrollHeight - scroller.clientHeight : 0;
	if (end - place.top <= AT_END) return { ...place, end: true };
	const edge = scroller.getBoundingClientRect().top;
	const rows = scroller.firstElementChild?.children ?? [];
	let low = 0;
	let high = rows.length;
	while (low < high) {
		const middle = (low + high) >> 1;
		if (rows[middle]!.getBoundingClientRect().bottom <= edge) low = middle + 1;
		else high = middle;
	}
	const element = rows[low];
	if (!(element instanceof HTMLElement)) return place;
	return { ...place, row: { element, offset: element.getBoundingClientRect().top - edge } };
}

/** Puts `scroller` at `place` now and before each frame for a moment, until the reader acts. Answers what ends it. */
function hold(scroller: HTMLElement, place: Place, ended: () => void): () => void {
	const until = performance.now() + HOLD_MS;
	let frame = 0;
	const stop = () => {
		cancelAnimationFrame(frame);
		for (const name of PERSON) window.removeEventListener(name, stop, { capture: true });
		ended();
	};
	const put = () => {
		const top = topOf(scroller, place);
		if (Math.abs(scroller.scrollTop - top) >= 1) scroller.scrollTop = top;
		if (Math.abs(scroller.scrollLeft - place.left) >= 1) scroller.scrollLeft = place.left;
	};
	const again = () => {
		if (!scroller.isConnected || performance.now() > until) return stop();
		put();
		frame = requestAnimationFrame(again);
	};
	for (const name of PERSON) window.addEventListener(name, stop, { capture: true, passive: true });
	put();
	frame = requestAnimationFrame(again);
	return stop;
}

/** Where `place` is now: the pane's new width breaks the lines anew, so a row lies elsewhere than it did. */
function topOf(scroller: HTMLElement, { top, end, row }: Place): number {
	if (end) return scroller.dataset.reversed === undefined ? scroller.scrollHeight - scroller.clientHeight : 0;
	if (row === undefined || !scroller.contains(row.element)) return top;
	const offset = row.element.getBoundingClientRect().top - scroller.getBoundingClientRect().top;
	return scroller.scrollTop + offset - row.offset;
}

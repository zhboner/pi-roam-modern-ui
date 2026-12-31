// The area below a conversation that holds the composer. On a phone it moves out with the finger as the reader scrolls
// on, and comes back as they scroll up, reach the end or write. It lies over the list and only its place changes, so the
// list keeps its size and the reader's row stays put. Roam gives a replacement no built-in dock, so this draws its own
// (transcript-dock.module.css).

import { useNarrowViewport } from "@earendil-works/pi-roam/v1/web";
import { TranscriptColumn, type TranscriptDockProps } from "@earendil-works/pi-roam/v1/web/transcript";
import { useLayoutEffect, useRef } from "react";
import styles from "./transcript-dock.module.css";

/** How long the scroll rests before a dock left half way goes in or out. */
const REST_MS = 120;

export function IslandTranscriptDock({ children }: TranscriptDockProps) {
	const slot = useRef<HTMLDivElement>(null);
	const narrow = useNarrowViewport();
	useLayoutEffect(() => {
		const dock = slot.current;
		const view = dock?.parentElement;
		if (!narrow || !dock || !view) return;
		return followScroll(dock, view);
	}, [narrow]);
	return (
		<div className={styles.slot} data-island-dock="" ref={slot}>
			<TranscriptColumn>
				<div className={styles.dock} data-main-foot="">
					{children}
				</div>
			</TranscriptColumn>
		</div>
	);
}

/** Moves `dock` with the scrolling of the list in `view`. Answers what undoes it. */
function followScroll(dock: HTMLElement, view: HTMLElement): () => void {
	let shift = 0;
	let up = false;
	let touching = false;
	let last: { readonly list: HTMLElement; readonly top: number; readonly height: number } | undefined;
	let rest: ReturnType<typeof setTimeout> | undefined;

	/** The to-end button's layer, which stands on the dock. */
	const layer = () => view.querySelector<HTMLElement>("[data-transcript-to-end]")?.parentElement ?? undefined;
	const move = (to: number, settle: boolean) => {
		if (to === shift) return;
		shift = to;
		for (const element of [dock, layer()]) {
			if (element === undefined) continue;
			element.toggleAttribute("data-island-settling", settle);
			element.style.translate = to === 0 ? "" : `0 ${to}px`;
		}
	};
	const show = () => move(0, true);
	/** The dock's height with the line that stands over its top edge (the subagents' bar, Share). */
	const reach = () => {
		const { top, bottom } = dock.getBoundingClientRect();
		const line = dock.querySelector('[class*="_dockLine"]')?.getBoundingClientRect();
		return bottom - (line === undefined || line.height === 0 ? top : Math.min(top, line.top));
	};
	const settle = () => {
		if (touching || last === undefined || shift === 0) return;
		const full = reach();
		if (shift >= full) return;
		const { list, top } = last;
		const left = endOf(list) - top;
		move(up || shift < full / 2 || left < full ? 0 : full, true);
	};
	const later = () => {
		clearTimeout(rest);
		rest = setTimeout(settle, REST_MS);
	};

	const onScroll = (event: Event) => {
		const list = event.target;
		if (!(list instanceof HTMLElement) || !list.hasAttribute("data-transcript-scroller")) return;
		const end = endOf(list);
		// Safari reports its rubber band as a place past the edge.
		const top = Math.min(end, Math.max(end - (list.scrollHeight - list.clientHeight), list.scrollTop));
		const before = last;
		last = { list, top, height: list.scrollHeight };
		// Rows that came or changed moved the list, not the reader.
		const same = before !== undefined && before.list === list && before.height === list.scrollHeight;
		const by = same ? top - before.top : 0;
		if (by !== 0) up = by < 0;
		if (dock.querySelector("[data-composer][data-keyboard-up]") !== null) return show();
		// Near the end the dock comes back with the last rows, and is whole at the end.
		move(Math.max(0, Math.min(shift + by, reach(), end - top)), false);
		later();
	};
	const onTouch = (event: TouchEvent) => {
		touching = event.touches.length > 0;
		if (!touching) later();
	};

	const measure = () => view.style.setProperty("--island-dock", `${dock.offsetHeight}px`);
	measure();
	view.dataset.islandDockView = "";
	const observer = new ResizeObserver(measure);
	observer.observe(dock);
	view.addEventListener("scroll", onScroll, { capture: true, passive: true });
	for (const name of ["touchstart", "touchend", "touchcancel"] as const)
		view.addEventListener(name, onTouch, { passive: true });
	dock.addEventListener("focusin", show);
	dock.addEventListener("input", show);
	return () => {
		clearTimeout(rest);
		observer.disconnect();
		view.removeEventListener("scroll", onScroll, { capture: true });
		for (const name of ["touchstart", "touchend", "touchcancel"] as const) view.removeEventListener(name, onTouch);
		dock.removeEventListener("focusin", show);
		dock.removeEventListener("input", show);
		move(0, false);
		delete view.dataset.islandDockView;
		view.style.removeProperty("--island-dock");
	};
}

/** The scroll position at the list's end: 0 where the list stands on its end, as Roam has it in an older Safari. */
function endOf(list: HTMLElement): number {
	return list.dataset.reversed === undefined ? list.scrollHeight - list.clientHeight : 0;
}

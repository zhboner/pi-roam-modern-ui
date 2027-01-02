// The foot of the rail, with its two groups: Inactive and Archive (rail-view.tsx). One is open at a time, and its rows
// grow and shrink, so the lines above them rise and sink. Archive is Roam's own: it takes its rows away the moment it
// folds. So a copy of the rows shrinks in their place, for both groups alike.

import { type MouseEvent, type ReactNode, useEffect, useRef } from "react";
import styles from "./rail-view.module.css";

const FOLDS = "[data-coding-archive-fold], [data-island-inactive-fold]";
const GROUPS = "[data-coding-archive], [data-island-inactive]";
const COPY = "[data-island-leaving]";
const ROWS = `:is([data-island-inactive-rows], [data-coding-archived]):not(${COPY})`;

/** One timing for both, so that as one group takes over from the other the foot goes straight to its new height. */
const MOVE = { duration: 280, easing: "cubic-bezier(0.22, 1, 0.36, 1)" };

const still = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Leaves a copy of `rows` in their group, which shrinks and goes. */
function shrink(rows: HTMLElement): void {
	const height = rows.offsetHeight;
	const copy = rows.cloneNode(true) as HTMLElement;
	copy.dataset.islandLeaving = "";
	copy.inert = true;
	for (const element of [copy, ...copy.querySelectorAll("[id]")]) element.removeAttribute("id");
	rows.after(copy);
	copy.scrollTop = rows.scrollTop;
	// Shown once the rows themselves are gone, which is before the next frame.
	copy.style.display = "none";
	requestAnimationFrame(() => {
		if (rows.isConnected) return copy.remove();
		copy.style.display = "";
		copy.animate([{ height: `${height}px` }, { height: "0px" }], MOVE).finished.then(
			() => copy.remove(),
			() => {},
		);
	});
}

export function RailDock({ inactiveOpen, children }: { readonly inactiveOpen: boolean; readonly children: ReactNode }) {
	const dock = useRef<HTMLDivElement>(null);
	/** The group the person just opened, and the height its rows start from. */
	const opening = useRef<{ readonly group: Element; readonly from: number }>(undefined);

	// The rows may come later than the press, once they are read.
	useEffect(() => {
		const element = dock.current;
		if (element === null) return;
		const observer = new MutationObserver(() => {
			const { group, from } = opening.current ?? {};
			const rows = group?.querySelector<HTMLElement>(ROWS);
			if (!rows) return;
			opening.current = undefined;
			if (!still()) rows.animate([{ height: `${from}px` }, { height: `${rows.offsetHeight}px` }], MOVE);
		});
		observer.observe(element, { childList: true, subtree: true });
		return () => observer.disconnect();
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
		const copy = group.querySelector<HTMLElement>(COPY);
		const from = copy?.offsetHeight ?? 0;
		copy?.remove();
		if (line.getAttribute("aria-expanded") === "true") {
			if (opening.current?.group === group) opening.current = undefined;
			const rows = group.querySelector<HTMLElement>(ROWS);
			if (rows && !still()) shrink(rows);
			return;
		}
		for (const other of currentTarget.querySelectorAll<HTMLElement>(FOLDS))
			if (other !== line && other.getAttribute("aria-expanded") === "true") other.click();
		opening.current = { group, from };
	};

	return (
		<div className={styles.dock} data-island-rail-dock="" onClickCapture={onClickCapture} ref={dock}>
			{children}
		</div>
	);
}

// Marks any scrollable container with `data-island-scrolling` while it scrolls, or while the pointer moves over its
// scrollbar. Shortly after, the mark says `leaving` while the bar fades, then goes, so scrollbars stay hidden at rest
// (island.module.css). The bars are the browser's own: this only says when they show.

import { useEffect } from "react";

const HIDE_DELAY_MS = 800;
/** As long as `scrollbar-leave` in island.module.css, or a little more. */
const LEAVE_MS = 320;

/** Whether the point is on a scrollbar of `element`: inside its box, past the area its content shows in. */
function onScrollbar(element: HTMLElement, x: number, y: number): boolean {
	const scrollsDown = element.scrollHeight > element.clientHeight;
	const scrollsAcross = element.scrollWidth > element.clientWidth;
	if (!scrollsDown && !scrollsAcross) return false;
	const box = element.getBoundingClientRect();
	const left = box.left + element.clientLeft;
	const top = box.top + element.clientTop;
	return (scrollsDown && x >= left + element.clientWidth) || (scrollsAcross && y >= top + element.clientHeight);
}

export function ScrollHide() {
	useEffect(() => {
		const timers = new Map<HTMLElement, ReturnType<typeof setTimeout>>();

		const clear = (target: HTMLElement) => {
			delete target.dataset.islandScrolling;
			timers.delete(target);
		};
		const leave = (target: HTMLElement) => {
			target.dataset.islandScrolling = "leaving";
			timers.set(target, setTimeout(clear, LEAVE_MS, target));
		};
		const reveal = (target: HTMLElement) => {
			target.dataset.islandScrolling = "";
			clearTimeout(timers.get(target));
			timers.set(target, setTimeout(leave, HIDE_DELAY_MS, target));
		};

		const onScroll = (event: Event) => {
			if (event.target instanceof HTMLElement) reveal(event.target);
		};
		const onPointerMove = (event: PointerEvent) => {
			const target = event.target;
			if (target instanceof HTMLElement && onScrollbar(target, event.clientX, event.clientY)) reveal(target);
		};

		document.addEventListener("scroll", onScroll, { capture: true, passive: true });
		document.addEventListener("pointermove", onPointerMove, { passive: true });
		return () => {
			document.removeEventListener("scroll", onScroll, { capture: true });
			document.removeEventListener("pointermove", onPointerMove);
			for (const [target, timer] of timers) {
				clearTimeout(timer);
				delete target.dataset.islandScrolling;
			}
		};
	}, []);
	return null;
}

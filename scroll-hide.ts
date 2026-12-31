// Marks any scrollable container with `data-island-scrolling` while it scrolls and clears it shortly after, so
// scrollbars stay hidden at rest and appear only while scrolling (island.module.css).

import { useEffect } from "react";

const HIDE_DELAY_MS = 800;

export function ScrollHide() {
	useEffect(() => {
		const timers = new WeakMap<HTMLElement, ReturnType<typeof setTimeout>>();

		const onScroll = (event: Event) => {
			const target = event.target;
			if (!(target instanceof HTMLElement)) return;
			target.dataset.islandScrolling = "";
			const prev = timers.get(target);
			if (prev !== undefined) clearTimeout(prev);
			timers.set(
				target,
				setTimeout(() => {
					delete target.dataset.islandScrolling;
					timers.delete(target);
				}, HIDE_DELAY_MS),
			);
		};

		document.addEventListener("scroll", onScroll, { capture: true, passive: true });
		return () => document.removeEventListener("scroll", onScroll, { capture: true });
	}, []);
	return null;
}

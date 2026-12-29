// Keeps the lines beside the rail still while it slides (motion.module.css). Left alone, the sheet changes width in
// every frame and its text breaks anew each time. Here each pane takes the width it ends with as the slide starts, and
// the pane uncovers it or cuts it off.

import { useLayoutEffect, useRef } from "react";

/** What a pane holds, and what the main area shows where it has no panes. */
const SCREENS = "[data-pane-element] > *, main > :not(:has([data-pane-body])) > :last-child";

/** What the eye follows in a conversation or on the start screen. */
const COLUMN = "[data-transcript-answer], [data-composer]";

export function RailSlide() {
	const mark = useRef<HTMLSpanElement>(null);
	useLayoutEffect(() => {
		const rail = mark.current?.closest<HTMLElement>("[data-coding-sidebar]");
		const app = rail?.closest<HTMLElement>("[data-coding-app]");
		// A phone's drawer slides over the conversation.
		if (!rail || !app) return;
		let letGo = () => {};
		const observer = new MutationObserver(() => {
			const screens = [...app.querySelectorAll<HTMLElement>(SCREENS)].map((screen) => {
				const pane = screen.closest("[data-pane-body]") ?? screen.parentElement!;
				const column = screen.querySelector(COLUMN) ?? screen;
				const place = () => column.getBoundingClientRect().left - pane.getBoundingClientRect().left;
				return { screen, place, from: place() };
			});
			letGo();
			// None with reduced motion.
			const slides = rail.getAnimations();
			const timing = slides[0]?.effect?.getComputedTiming();
			if (timing === undefined) return;
			const { duration, easing } = timing;
			// Look at the slide's end, then go back to its start. All of it happens before the next frame.
			for (const slide of slides) {
				slide.pause();
				slide.currentTime = Number(duration) - 0.01;
			}
			const ends = screens.map(({ screen, place }) => ({
				width: screen.getBoundingClientRect().width,
				to: place(),
			}));
			for (const slide of slides) {
				slide.currentTime = 0;
				slide.play();
			}
			const shifts = screens.map(({ screen, from }, index) => {
				const { width, to } = ends[index]!;
				screen.style.inlineSize = `${width}px`;
				return screen.animate([{ translate: `${from - to}px` }, { translate: "0px" }], { duration, easing });
			});
			app.dataset.islandSlides = "";
			const done = () => {
				for (const shift of shifts) shift.cancel();
				for (const { screen } of screens) screen.style.inlineSize = "";
				delete app.dataset.islandSlides;
				letGo = () => {};
			};
			letGo = done;
			// A slide turned around is cancelled, and by then the next one has let go of this one.
			slides[0]!.finished.then(() => letGo === done && done()).catch(() => {});
		});
		observer.observe(rail, { attributeFilter: ["data-collapsed"] });
		return () => {
			observer.disconnect();
			letGo();
		};
	}, []);
	return <span hidden ref={mark} />;
}

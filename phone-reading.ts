// What a phone's conversation does while it is read. As the reader scrolls on, the title bar, the tabs and the composer
// slide out. They come back as the reader scrolls up, reaches the end, or writes. All three lie over the list, which
// reaches from edge to edge of the page: it keeps its size, so the reader's row stays put (transcript-dock.module.css).

/** How far the reader scrolls one way before the page answers. */
const TURN = 24;
/** This near its end the list shows all, and it takes this much more to hide them again. */
const NEAR_END = 40;
const PAST_END = 200;
/** How long the scroll rests before a press on the to-end button is over. */
const REST_MS = 160;

/** The conversation whose page this is: others may be mounted unseen, in the tabs of subagents. */
let shown: HTMLElement | undefined;

/** Follows the list in `view`, whose composer is in `slot`. Answers what undoes it. */
export function followReading(slot: HTMLElement, view: HTMLElement): () => void {
	const root = document.documentElement;
	const body = view.closest<HTMLElement>("[data-coding-strip-body]");
	let reading = false;
	let gliding = false;
	let run = 0;
	let last: { readonly list: HTMLElement; readonly top: number; readonly height: number } | undefined;
	let rest: ReturnType<typeof setTimeout> | undefined;

	const release = () => {
		if (shown !== view) return;
		shown = undefined;
		for (const name of ["data-island-heads", "data-island-reading"]) root.removeAttribute(name);
		for (const name of ["--island-bar", "--island-heads"]) root.style.removeProperty(name);
	};

	/** Notes the room that the dock, the title bar and the tabs take while all show. */
	const measure = () => {
		if (slot.offsetHeight === 0) {
			set(false);
			return release();
		}
		view.style.setProperty("--island-dock", `${slot.offsetHeight}px`);
		if (body === null) return;
		shown = view;
		// A bar shared with the host holds the host's own buttons, so it stays.
		const bar = document.querySelector<HTMLElement>("[data-title-bar][data-standalone-phone-bar]");
		const strip = body.parentElement?.querySelector<HTMLElement>(":scope > [data-coding-strip]");
		const above = bar?.offsetHeight ?? 0;
		root.style.setProperty("--island-bar", `${above}px`);
		root.style.setProperty("--island-heads", `${above + (strip?.offsetHeight ?? 0)}px`);
		root.toggleAttribute("data-island-heads", true);
		for (const head of [bar, strip]) if (head) sizes.observe(head);
	};

	function set(next: boolean): void {
		run = 0;
		if (next === reading) return;
		reading = next;
		if (shown === view) root.toggleAttribute("data-island-reading", next);
		// The subagents' bar and Share stand in a line over the dock's top edge, and go with it.
		const { top, bottom } = slot.getBoundingClientRect();
		const line = slot.querySelector('[class*="_dockLine"]')?.getBoundingClientRect();
		const reach = bottom - (line === undefined || line.height === 0 ? top : Math.min(top, line.top));
		view.style.setProperty("--island-drop", `${next ? reach : 0}px`);
	}
	const show = () => set(false);

	const onScroll = (event: Event) => {
		const list = event.target;
		if (!(list instanceof HTMLElement) || !list.hasAttribute("data-transcript-scroller")) return;
		// An older Safari stands the list on its end, where 0 is the end.
		const room = list.scrollHeight - list.clientHeight;
		const end = list.dataset.reversed === undefined ? room : 0;
		// Safari reports its rubber band as a place past the edge.
		const top = Math.min(end, Math.max(end - room, list.scrollTop));
		const before = last;
		last = { list, top, height: list.scrollHeight };
		clearTimeout(rest);
		rest = setTimeout(() => {
			gliding = false;
		}, REST_MS);
		const left = end - top;
		if (left <= NEAR_END || top - (end - room) <= NEAR_END) return show();
		// Rows that came or changed moved the list, not the reader.
		if (gliding || before?.list !== list || before.height !== list.scrollHeight) return;
		const by = top - before.top;
		run = Math.sign(by) === Math.sign(run) ? run + by : by;
		if (run <= -TURN) show();
		else if (run >= TURN && left > PAST_END && slot.querySelector("[data-composer][data-keyboard-up]") === null)
			set(true);
	};
	const onClick = (event: MouseEvent) => {
		if (!(event.target instanceof Element) || event.target.closest("[data-transcript-to-end]") === null) return;
		gliding = true;
		show();
	};
	/** The keyboard may reach what slid out. */
	const onFocus = (event: FocusEvent) => {
		if (!(event.target instanceof Element)) return;
		if (slot.contains(event.target) || event.target.closest("[data-title-bar], [data-coding-strip]") !== null) show();
	};

	const sizes = new ResizeObserver(measure);
	sizes.observe(slot);
	// The tabs come and go with what the session has to show.
	const heads = new MutationObserver(measure);
	if (body?.parentElement) heads.observe(body.parentElement, { childList: true });
	measure();
	view.dataset.islandDockView = "";
	view.addEventListener("scroll", onScroll, { capture: true, passive: true });
	view.addEventListener("click", onClick, { capture: true });
	document.addEventListener("focusin", onFocus);
	slot.addEventListener("input", show);
	return () => {
		clearTimeout(rest);
		sizes.disconnect();
		heads.disconnect();
		view.removeEventListener("scroll", onScroll, { capture: true });
		view.removeEventListener("click", onClick, { capture: true });
		document.removeEventListener("focusin", onFocus);
		slot.removeEventListener("input", show);
		set(false);
		release();
		delete view.dataset.islandDockView;
		for (const name of ["--island-dock", "--island-drop"]) view.style.removeProperty(name);
	};
}

// The rail puts a branch inside its list item. Files puts the children directly after their folder in a flat tree.
// Follow only a fold the person pressed, so loading the page or refreshing a directory never animates the whole tree.
import { useEffect } from "react";

const RAIL = "[data-coding-fold], [data-coding-things-group], [data-coding-things-fold]";
const FOLDER = '[data-files-rows] [role="treeitem"][aria-expanded]';
const MOVE = { duration: 280, easing: "cubic-bezier(0.22, 1, 0.36, 1)", fill: "forwards" } as const;

/** The visible rows that follow a branch, including the siblings of its ancestors in the rail. */
function following(row: Element, flat: boolean, limit: number): Element[] {
	const rows: Element[] = [];
	for (
		let at: Element | null = row;
		at;
		at = flat ? null : (at.parentElement?.closest("[data-coding-browse] li") ?? null)
	) {
		for (let next = at.nextElementSibling; next; next = next.nextElementSibling) {
			if (next.getBoundingClientRect().top >= limit) return rows;
			rows.push(next);
		}
	}
	return rows;
}

/** Elanor marks a folder's descendants by depth. Stop at the edge rather than measuring the whole listing. */
function filesBelow(folder: Element) {
	const rows: Element[] = [];
	const level = Number(folder.getAttribute("aria-level"));
	for (
		let at = folder.nextElementSibling;
		at && Number(at.getAttribute("aria-level")) > level;
		at = at.nextElementSibling
	) {
		if (at.getBoundingClientRect().top >= innerHeight) break;
		rows.push(at);
	}
	return rows;
}

/** Whether a branch is on its way, from the press on. */
let moving = false;
export const treeMoves = (): boolean => moving;

const NESTED = ":scope > div[style*='--rail-depth']";

/** The rows have their final layout throughout. Reveal the branch and shift the following rows by the same distance. */
function watch(button: HTMLElement, row: HTMLElement, box: HTMLElement, flat: boolean, release: () => void) {
	const opening = button.getAttribute("aria-expanded") === "false";
	const before = box.getBoundingClientRect();
	const after = flat && opening ? row.nextElementSibling : null;
	const leaving = opening ? [] : flat ? filesBelow(row) : Array.from(row.querySelectorAll(NESTED));
	const top = flat && leaving[0] ? leaving[0].getBoundingClientRect().top - before.top : 0;
	const animations: Animation[] = [];
	let ghost: HTMLElement | undefined;
	// A directory with one entry can be exactly as high as its loading line. Ask for a measurement on
	// replacement too, even when the layout size didn't change.
	const entries = new MutationObserver(() => {
		observer.unobserve(box);
		observer.observe(box);
	});
	const observer = new ResizeObserver(() => {
		if (!button.isConnected) return cleanup();
		if (button.getAttribute("aria-expanded") !== String(opening)) return;
		if (flat && opening && row.nextElementSibling?.hasAttribute("data-files-loading")) return;
		const change = box.getBoundingClientRect().height - before.height;
		if (opening ? change <= 0 : change >= 0) return;
		// If the directory ends the tree, one clip can reveal every new file. Its top edge stays fixed.
		const tail = flat && opening && !after;
		const contents = !opening ? [] : tail ? [box] : flat ? filesBelow(row) : Array.from(row.querySelectorAll(NESTED));
		if (opening && !contents.length) return;
		const last = flat && opening ? after?.previousElementSibling : row;
		const distance = Math.abs(change);
		const below = last ? following(last, flat, innerHeight + (opening ? distance : 0)) : [];
		const start = contents[0]?.getBoundingClientRect().top ?? 0;
		const edges = contents.map((child) => child.getBoundingClientRect().bottom - start);
		disconnect();
		// Reuse detached nodes for the exit. They take no space and can't take focus or a press.
		if (leaving.length && leaving.every((child) => !child.isConnected)) {
			ghost = document.createElement("div");
			ghost.inert = true;
			ghost.dataset.islandTreeLeaving = "";
			if (flat) ghost.style.insetBlockStart = `${top}px`;
			ghost.append(...leaving);
			box.append(ghost);
			animations.push(ghost.animate([{ clipPath: "inset(0 0 0% 0)" }, { clipPath: "inset(0 0 100% 0)" }], MOVE));
		}
		for (const sibling of below) {
			animations.push(
				sibling.animate([{ translate: `0 ${opening ? -distance : distance}px` }, { translate: "0 0" }], MOVE),
			);
		}
		// Cut the flat rows at a common moving edge, so none show through the siblings sliding down.
		contents.forEach((child, index) => {
			const edge = tail ? distance : edges[index]!;
			animations.push(
				child.animate(
					[
						{ clipPath: `inset(0 0 ${edge}px 0)`, opacity: tail ? 1 : 0.4 },
						{ clipPath: `inset(0 0 ${edge - distance}px 0)`, opacity: 1 },
					],
					MOVE,
				),
			);
		});
		void Promise.allSettled(animations.map((a) => a.finished)).then(cleanup);
	});
	const disconnect = () => {
		observer.disconnect();
		entries.disconnect();
		clearTimeout(expire);
	};
	const cleanup = () => {
		disconnect();
		for (const animation of animations) animation.cancel();
		ghost?.remove();
		release();
	};
	// An empty folder or a click on a menu within its line might never change the size.
	const expire = setTimeout(cleanup, 3000);
	if (flat && opening) entries.observe(box, { childList: true });
	observer.observe(box);
	return cleanup;
}

export function TreeMotion() {
	useEffect(() => {
		let stop = () => {};
		const press = (event: MouseEvent | KeyboardEvent) => {
			if (!(event.target instanceof Element)) return;
			if (event instanceof KeyboardEvent && !["ArrowLeft", "ArrowRight", "Enter", " "].includes(event.key)) return;
			const button = event.target.closest<HTMLElement>(`${RAIL}, ${FOLDER}`);
			if (!button) return;
			const flat = button.matches(FOLDER);
			// A rail button also sends a click when activated with the keyboard.
			if (event instanceof KeyboardEvent && !flat) return;
			const row = flat ? button : button.closest<HTMLElement>("[data-coding-browse] li");
			const box = flat ? row?.parentElement : row;
			if (!row || !box) return;
			stop();
			if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
			const cancel = watch(button, row, box, flat, () => {
				if (stop !== cancel) return;
				stop = () => {};
				moving = false;
			});
			stop = cancel;
			moving = true;
		};
		document.addEventListener("click", press, true);
		document.addEventListener("keydown", press, true);
		return () => {
			stop();
			document.removeEventListener("click", press, true);
			document.removeEventListener("keydown", press, true);
		};
	}, []);
	return null;
}

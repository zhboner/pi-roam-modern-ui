// Files puts a folder's entries directly after it, in a flat tree. Follow only a fold the person pressed, so refreshing
// a directory never animates the whole tree. The rail's list has its own motion (list-motion.ts).
import { useEffect } from "react";

const FOLDER = '[data-files-rows] [role="treeitem"][aria-expanded]';
const MOVE = { duration: 280, easing: "cubic-bezier(0.22, 1, 0.36, 1)", fill: "forwards" } as const;

/** The visible rows that follow a branch. */
function following(row: Element, limit: number): Element[] {
	const rows: Element[] = [];
	for (let next = row.nextElementSibling; next; next = next.nextElementSibling) {
		if (next.getBoundingClientRect().top >= limit) break;
		rows.push(next);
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

/** The rows have their final layout throughout. Reveal the branch and shift the following rows by the same distance. */
function watch(folder: HTMLElement, tree: HTMLElement, release: () => void) {
	const opening = folder.getAttribute("aria-expanded") === "false";
	const before = tree.getBoundingClientRect();
	const after = opening ? folder.nextElementSibling : null;
	const leaving = opening ? [] : filesBelow(folder);
	const top = leaving[0] ? leaving[0].getBoundingClientRect().top - before.top : 0;
	const animations: Animation[] = [];
	let ghost: HTMLElement | undefined;
	// A directory with one entry can be exactly as high as its loading line. Ask for a measurement on
	// replacement too, even when the layout size didn't change.
	const entries = new MutationObserver(() => {
		observer.unobserve(tree);
		observer.observe(tree);
	});
	const observer = new ResizeObserver(() => {
		if (!folder.isConnected) return cleanup();
		if (folder.getAttribute("aria-expanded") !== String(opening)) return;
		if (opening && folder.nextElementSibling?.hasAttribute("data-files-loading")) return;
		const change = tree.getBoundingClientRect().height - before.height;
		if (opening ? change <= 0 : change >= 0) return;
		// If the directory ends the tree, one clip can reveal every new file. Its top edge stays fixed.
		const tail = opening && !after;
		const contents = !opening ? [] : tail ? [tree] : filesBelow(folder);
		if (opening && !contents.length) return;
		const last = opening ? after?.previousElementSibling : folder;
		const distance = Math.abs(change);
		const below = last ? following(last, innerHeight + (opening ? distance : 0)) : [];
		const start = contents[0]?.getBoundingClientRect().top ?? 0;
		const edges = contents.map((child) => child.getBoundingClientRect().bottom - start);
		disconnect();
		// Reuse detached nodes for the exit. They take no space and can't take focus or a press.
		if (leaving.length && leaving.every((child) => !child.isConnected)) {
			ghost = document.createElement("div");
			ghost.inert = true;
			ghost.dataset.islandTreeLeaving = "";
			ghost.style.insetBlockStart = `${top}px`;
			ghost.append(...leaving);
			tree.append(ghost);
			animations.push(ghost.animate([{ clipPath: "inset(0 0 0% 0)" }, { clipPath: "inset(0 0 100% 0)" }], MOVE));
		}
		for (const sibling of below) {
			animations.push(
				sibling.animate([{ translate: `0 ${opening ? -distance : distance}px` }, { translate: "0 0" }], MOVE),
			);
		}
		// Cut the rows at a common moving edge, so none show through the siblings sliding down.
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
	if (opening) entries.observe(tree, { childList: true });
	observer.observe(tree);
	return cleanup;
}

export function TreeMotion() {
	useEffect(() => {
		let stop = () => {};
		const press = (event: MouseEvent | KeyboardEvent) => {
			if (!(event.target instanceof Element)) return;
			if (event instanceof KeyboardEvent && !["ArrowLeft", "ArrowRight", "Enter", " "].includes(event.key)) return;
			const folder = event.target.closest<HTMLElement>(FOLDER);
			const tree = folder?.parentElement;
			if (!folder || !tree) return;
			stop();
			if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
			const cancel = watch(folder, tree, () => {
				if (stop === cancel) stop = () => {};
			});
			stop = cancel;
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

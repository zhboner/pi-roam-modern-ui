// Where the rail's foot takes the Plugins status (rail-foot.tsx), which only the title bar is given (title-bar.tsx).

import { useSyncExternalStore } from "react";

let slot: HTMLElement | null = null;
const listeners = new Set<() => void>();

function show(element: HTMLElement | null): void {
	slot = element;
	for (const changed of listeners) changed();
}

/** The `ref` of the place in the foot. */
export function railPluginsSlot(element: HTMLElement): () => void {
	show(element);
	return () => {
		// On a change of width the next foot may be there already.
		if (slot === element) show(null);
	};
}

const subscribe = (changed: () => void) => {
	listeners.add(changed);
	return () => listeners.delete(changed);
};

/** The place while a foot with one is on the page, in a phone's closed drawer too; else `null`. */
export function useRailPluginsSlot(): HTMLElement | null {
	return useSyncExternalStore(subscribe, () => slot);
}

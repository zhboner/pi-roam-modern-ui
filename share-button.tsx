// Share in the composer's footer, left of where the session works. Roam draws it in a line above the composer and offers
// no way to place it, so this button shows what that one shows and passes the press on to it. The one above hides only
// while this one stands in for it (share-button.module.css), so a reader without a composer keeps Roam's.

import { useLayoutEffect, useRef, useState } from "react";
import styles from "./share-button.module.css";

const ORIGINAL = "button[data-coding-here]";

export function ShareButton() {
	const mark = useRef<HTMLSpanElement>(null);
	const button = useRef<HTMLButtonElement>(null);
	const original = useRef<HTMLButtonElement | null>(null);
	/** Roam's label. Undefined while it shows no Share here. */
	const [label, setLabel] = useState<string>();

	useLayoutEffect(() => {
		const dock = mark.current?.closest("[data-main-foot]");
		if (!dock) return;
		const read = () => {
			// The line above the composer comes once the session has loaded. Only the dock's own children and that line are
			// watched, not the composer, which changes with every letter.
			observer.disconnect();
			observer.observe(dock, { childList: true });
			const line = dock.querySelector(':scope > [class*="_dockLine"]');
			if (line) observer.observe(line, { attributes: true, characterData: true, childList: true, subtree: true });
			const found = line?.querySelector<HTMLButtonElement>(ORIGINAL) ?? null;
			original.current = found;
			setLabel(found === null ? undefined : (found.getAttribute("aria-label") ?? ""));
			if (found !== null)
				button.current?.replaceChildren(...[...found.childNodes].map((node) => node.cloneNode(true)));
		};
		const observer = new MutationObserver(read);
		read();
		return () => observer.disconnect();
	}, []);

	return (
		<span className={styles.slot} ref={mark}>
			<button
				aria-haspopup="dialog"
				aria-label={label}
				className={styles.share}
				data-island-share={label === undefined ? undefined : ""}
				hidden={label === undefined}
				onClick={() => original.current?.click()}
				ref={button}
				title={label}
				type="button"
			/>
		</span>
	);
}

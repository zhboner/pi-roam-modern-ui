// The composer's footer: the built-in row, with Share before the work location (share-button.tsx) and the context meter
// redrawn as a ring (island.module.css). The page offers the figure only as a drawn meter, so the ring's share is read from the meter.

import type { ComposerFooterViewProps } from "@earendil-works/pi-roam/v1/web/transcript";
import { useLayoutEffect, useRef } from "react";
import { ShareButton } from "./share-button.tsx";

export function IslandComposerFooter({ BuiltIn, ...parts }: ComposerFooterViewProps) {
	const row = useRef<HTMLSpanElement>(null);
	useLayoutEffect(() => {
		const element = row.current;
		if (element === null) return;
		const read = () => {
			const used = element.querySelector('[data-figure="context"] [role="meter"]')?.getAttribute("aria-valuenow");
			element.style.setProperty("--island-context", `${used ?? 0}%`);
		};
		read();
		const observer = new MutationObserver(read);
		observer.observe(element, { attributeFilter: ["aria-valuenow"], childList: true, subtree: true });
		return () => observer.disconnect();
	}, []);
	return (
		<span data-island-footer="" ref={row}>
			<BuiltIn
				{...parts}
				BuiltIn={BuiltIn}
				location={
					<>
						<ShareButton />
						{parts.location}
					</>
				}
			/>
		</span>
	);
}

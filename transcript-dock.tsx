// The area below a conversation that holds the composer. On a phone it slides out with the title bar and the tabs as the
// reader scrolls on (phone-reading.ts). Roam gives a replacement no built-in dock, so this draws its own
// (transcript-dock.module.css).

import { useNarrowViewport } from "@earendil-works/pi-roam/v1/web";
import { TranscriptColumn, type TranscriptDockProps } from "@earendil-works/pi-roam/v1/web/transcript";
import { useLayoutEffect, useRef } from "react";
import { followReading } from "./phone-reading.ts";
import styles from "./transcript-dock.module.css";

export function IslandTranscriptDock({ children }: TranscriptDockProps) {
	const slot = useRef<HTMLDivElement>(null);
	const narrow = useNarrowViewport();
	useLayoutEffect(() => {
		const element = slot.current;
		const view = element?.parentElement;
		if (!narrow || !element || !view) return;
		return followReading(element, view);
	}, [narrow]);
	return (
		<div className={styles.slot} data-island-dock="" ref={slot}>
			<TranscriptColumn>
				<div className={styles.dock} data-main-foot="">
					{children}
				</div>
			</TranscriptColumn>
		</div>
	);
}

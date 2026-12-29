// The session's name in the title bar while the rail is out of view. On a desktop the band of tabs already says it
// (tab-bar.tsx), and a second one would push the tabs out of the window's top row.

import { useNarrowViewport } from "@earendil-works/pi-roam/v1/web";
import type { CodingScreenTitleProps } from "@earendil-works/pi-roam/v1/web/coding";

export function IslandScreenTitle({ shows, BuiltIn }: CodingScreenTitleProps) {
	const narrow = useNarrowViewport();
	return shows.kind === "session" && !narrow ? null : <BuiltIn shows={shows} />;
}

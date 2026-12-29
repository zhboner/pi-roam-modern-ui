// The server's side: the accent and the text size as preferences of the person, and the head scripts that show them at once.

import { defineFacet } from "@earendil-works/pi-roam/v1";
import { PageHeadScripts } from "@earendil-works/pi-roam/v1/server";
import { Preferences } from "@earendil-works/pi-roam/v1/server/preferences";
import { ACCENT_HEAD_SCRIPT, Accent } from "./accent.ts";
import { TEXT_SIZE_HEAD_SCRIPT, TextSize } from "./text-size.ts";

export default defineFacet((_host, self) => {
	self.contribute(Preferences, [Accent, TextSize]);
	self.contribute(PageHeadScripts, { source: `${ACCENT_HEAD_SCRIPT}\n${TEXT_SIZE_HEAD_SCRIPT}`, when: "always" });
});

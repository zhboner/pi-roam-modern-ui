// The server's side: the accent as a preference of the person, and the head script that paints it at once.

import { defineFacet } from "@earendil-works/pi-roam/v1";
import { PageHeadScripts } from "@earendil-works/pi-roam/v1/server";
import { Preferences } from "@earendil-works/pi-roam/v1/server/preferences";
import { ACCENT_HEAD_SCRIPT, Accent } from "./accent.ts";

export default defineFacet((_host, self) => {
	self.contribute(Preferences, [Accent]);
	self.contribute(PageHeadScripts, { source: ACCENT_HEAD_SCRIPT, when: "always" });
});

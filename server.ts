// The server's side: the accent, the text size and the folding as preferences of the person, the head scripts that show them at once,
// and the lists of sessions and the marks behind the rail's Inactive and Needs attention groups.

import { defineFacet } from "@earendil-works/pi-roam/v1";
import { PageHeadScripts, serveMarks, serveSelections } from "@earendil-works/pi-roam/v1/server";
import { Preferences } from "@earendil-works/pi-roam/v1/server/preferences";
import { ACCENT_HEAD_SCRIPT, Accent } from "./accent.ts";
import { AsksCleared, FailureSeen } from "./attention-marks.ts";
import { FoldWork } from "./fold-work.ts";
import { NO_ZOOM_HEAD_SCRIPT } from "./no-zoom.ts";
import { AttentionSessions, RailSessions } from "./rail-sessions.ts";
import { TEXT_SIZE_HEAD_SCRIPT, TextSize } from "./text-size.ts";

export default defineFacet((host, self) => {
	serveSelections(host, [RailSessions, AttentionSessions]);
	serveMarks(host, [FailureSeen, AsksCleared]);
	self.contribute(Preferences, [Accent, TextSize, FoldWork]);
	self.contribute(PageHeadScripts, {
		source: `${ACCENT_HEAD_SCRIPT}\n${TEXT_SIZE_HEAD_SCRIPT}\n${NO_ZOOM_HEAD_SCRIPT}`,
		when: "always",
	});
});

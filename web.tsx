// The page's side: the theme's styles, the parts drawn anew, the accent and the text size.

import { defineFacet, Translations } from "@earendil-works/pi-roam/v1";
import { Project } from "@earendil-works/pi-roam/v1/coding";
import { Components, componentOf, pageHold } from "@earendil-works/pi-roam/v1/web";
import { messages as chromeMessages, TitleBarView } from "@earendil-works/pi-roam/v1/web/chrome";
import {
	CodingRailRows,
	CodingRailSections,
	CodingScreenTitle,
	RailFootView,
	RailView,
} from "@earendil-works/pi-roam/v1/web/coding";
import { PaneTabBar } from "@earendil-works/pi-roam/v1/web/layout";
import { preferenceView } from "@earendil-works/pi-roam/v1/web/preferences";
import { AnswerFoot, ComposerFooterView, TranscriptDock } from "@earendil-works/pi-roam/v1/web/transcript";
import { Accent } from "./accent.ts";
import { AccentHold, AccentPicker } from "./accent-view.tsx";
import { ArchiveNotice } from "./archive-notice.tsx";
import { IslandComposerFooter } from "./composer-footer.tsx";
import { ComposerLine } from "./composer-line.ts";
import { FoldWork } from "./fold-work.ts";
import { FoldWorkPicker, IslandAnswerFoot } from "./fold-work-view.tsx";
import { messages } from "./messages.ts";
import { ModalPage } from "./modal-page.tsx";
import { islandPlugin } from "./plugin.ts";
import { ProjectMark } from "./project-mark.tsx";
import { IslandRailFoot } from "./rail-foot.tsx";
import { RailInboxButton } from "./rail-nav.tsx";
import { RailSlide } from "./rail-slide.tsx";
import { IslandRailView } from "./rail-view.tsx";
import { IslandScreenTitle } from "./screen-title.tsx";
import { ScrollHide } from "./scroll-hide.ts";
import { ScrollKeep } from "./scroll-keep.ts";
import { SessionArchive } from "./session-archive.tsx";
import { IslandTabBar } from "./tab-bar.tsx";
import { TextSize } from "./text-size.ts";
import { TextSizeHold, TextSizePicker } from "./text-size-view.tsx";
import { IslandTitleBar } from "./title-bar.tsx";
import { IslandTranscriptDock } from "./transcript-dock.tsx";
import { TreeMotion } from "./tree-motion.ts";
import "./misans.module.css";
import "./theme.module.css";
import "./island.module.css";
import "./surfaces.module.css";
import "./third-party.module.css";
import "./markdown.module.css";
import "./motion.module.css";
import "./settings.module.css";
import "./palettes.module.css";

export default defineFacet((_host, self) => {
	self.contribute(Components, [
		componentOf(TitleBarView, IslandTitleBar, { replaces: true }),
		componentOf(RailView, IslandRailView, { replaces: true }),
		componentOf(RailFootView, IslandRailFoot, { replaces: true }),
		componentOf(PaneTabBar, IslandTabBar, { replaces: true }),
		componentOf(CodingScreenTitle, IslandScreenTitle, { replaces: true }),
		componentOf(ComposerFooterView, IslandComposerFooter, { replaces: true }),
		componentOf(AnswerFoot, IslandAnswerFoot, { replaces: true }),
		componentOf(TranscriptDock, IslandTranscriptDock, { replaces: true }),
	]);
	self.contribute(CodingRailSections, [
		{
			slot: "header",
			part: islandPlugin.id("rail-inbox"),
			// Between "+ New" and Search (order 2).
			order: 1,
			component: RailInboxButton,
		},
		{
			slot: "body",
			part: islandPlugin.id("archive-notice"),
			// After Archive.
			order: 91,
			component: ArchiveNotice,
		},
		{ slot: "body", part: islandPlugin.id("rail-slide"), order: 92, component: RailSlide },
		{ slot: "body", part: islandPlugin.id("session-archive"), order: 93, component: SessionArchive },
	]);
	self.contribute(CodingRailRows, [{ kind: Project.name, mark: ProjectMark }]);
	pageHold(self, AccentHold);
	pageHold(self, TextSizeHold);
	pageHold(self, ComposerLine);
	pageHold(self, ModalPage);
	pageHold(self, ScrollHide);
	pageHold(self, ScrollKeep);
	pageHold(self, TreeMotion);
	preferenceView(self, {
		preference: Accent,
		title: messages.message("accent"),
		description: messages.message("accentHint"),
		// Beside Theme.
		group: chromeMessages.message("appearance"),
		component: AccentPicker,
	});
	preferenceView(self, {
		preference: TextSize,
		title: messages.message("textSize"),
		description: messages.message("textSizeHint"),
		group: chromeMessages.message("appearance"),
		component: TextSizePicker,
	});
	preferenceView(self, {
		preference: FoldWork,
		title: messages.message("foldWork"),
		description: messages.message("foldWorkHint"),
		group: chromeMessages.message("appearance"),
		component: FoldWorkPicker,
	});
	self.contribute(Translations, messages.translations);
});

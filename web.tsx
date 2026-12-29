// The page's side: the theme's styles, the parts drawn anew, and the accent.

import { defineFacet, Translations } from "@earendil-works/pi-roam/v1";
import { Components, componentOf, pageHold } from "@earendil-works/pi-roam/v1/web";
import { messages as chromeMessages } from "@earendil-works/pi-roam/v1/web/chrome";
import { CodingScreenTitle } from "@earendil-works/pi-roam/v1/web/coding";
import { PaneTabBar } from "@earendil-works/pi-roam/v1/web/layout";
import { preferenceView } from "@earendil-works/pi-roam/v1/web/preferences";
import { ComposerFooterView } from "@earendil-works/pi-roam/v1/web/transcript";
import { Accent } from "./accent.ts";
import { AccentHold, AccentPicker } from "./accent-view.tsx";
import { IslandComposerFooter } from "./composer-footer.tsx";
import { messages } from "./messages.ts";
import { IslandScreenTitle } from "./screen-title.tsx";
import { IslandTabBar } from "./tab-bar.tsx";
import "./misans.module.css";
import "./theme.module.css";
import "./island.module.css";
import "./palettes.module.css";

export default defineFacet((_host, self) => {
	self.contribute(Components, [
		componentOf(PaneTabBar, IslandTabBar, { replaces: true }),
		componentOf(CodingScreenTitle, IslandScreenTitle, { replaces: true }),
		componentOf(ComposerFooterView, IslandComposerFooter, { replaces: true }),
	]);
	pageHold(self, AccentHold);
	preferenceView(self, {
		preference: Accent,
		title: messages.message("accent"),
		description: messages.message("accentHint"),
		// Beside Theme.
		group: chromeMessages.message("appearance"),
		component: AccentPicker,
	});
	self.contribute(Translations, messages.translations);
});

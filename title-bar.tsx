// The window's title bar. Where the page has the coding rail, the rail's foot holds the person's account and the Plugins
// status (rail-foot.tsx), on a desktop and in a phone's drawer alike, so the bar leaves them out. A phone's page without
// the rail keeps them in the bar, and so does a bar shared with the host, whose menu holds more than the account.

import { useNarrowViewport, usePageView } from "@earendil-works/pi-roam/v1/web";
import { PluginsApp, type TitleBarViewProps, useSharedPhoneBar } from "@earendil-works/pi-roam/v1/web/chrome";
import { createPortal } from "react-dom";
import { useRailPluginsSlot } from "./rail-plugins-slot.ts";

export function IslandTitleBar(model: TitleBarViewProps) {
	const { BuiltIn, plugins } = model;
	const narrow = useNarrowViewport();
	const sharedPhoneBar = useSharedPhoneBar();
	const page = usePageView();
	const slot = useRailPluginsSlot();
	const isPlugins = page.kind === "app" && page.app.id === PluginsApp;
	const hasRail = !sharedPhoneBar && (narrow ? slot !== null : model.form === "row" || isPlugins);

	if (!hasRail) return <BuiltIn {...model} />;
	return (
		<>
			<BuiltIn {...model} account={null} home={null} plugins={null} />
			{slot === null ? null : createPortal(plugins, slot)}
		</>
	);
}

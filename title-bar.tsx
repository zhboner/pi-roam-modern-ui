// The window's title bar: on desktop pages that show the coding rail (Coding and Plugins), the app links live in the
// rail under "+ New" (rail-nav.tsx) and the plugin update indicator moves into the bottom-left rail foot as an
// icon-only button, keeping the top-right bar clean with only the account avatar (and any connection warning).

import { useNarrowViewport, usePageView } from "@earendil-works/pi-roam/v1/web";
import { PluginsApp, type TitleBarViewProps, useSharedPhoneBar } from "@earendil-works/pi-roam/v1/web/chrome";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";

export function IslandTitleBar(model: TitleBarViewProps) {
	const { BuiltIn, plugins } = model;
	const narrow = useNarrowViewport();
	const sharedPhoneBar = useSharedPhoneBar();
	const page = usePageView();
	const isPlugins = page.kind === "app" && page.app.id === PluginsApp;
	const hasRail = !narrow && !sharedPhoneBar && (model.form === "row" || isPlugins);
	const slot = useRailPluginsSlot(hasRail && plugins !== null && plugins !== undefined);

	if (!hasRail) return <BuiltIn {...model} />;
	return (
		<>
			<BuiltIn {...model} account={null} home={null} plugins={null} />
			{slot !== null && plugins !== null && plugins !== undefined ? createPortal(plugins, slot) : null}
		</>
	);
}

/** Finds `[data-island-rail-plugins]` inside the bottom-left rail foot, watching if the rail mounts slightly later. */
function useRailPluginsSlot(needed: boolean): HTMLElement | null {
	const [slot, setSlot] = useState<HTMLElement | null>(null);
	useEffect(() => {
		if (!needed) {
			setSlot(null);
			return;
		}
		const find = () => document.querySelector<HTMLElement>("[data-island-rail-plugins]");
		const existing = find();
		if (existing !== null) {
			setSlot(existing);
			return;
		}
		const observer = new MutationObserver(() => {
			const found = find();
			if (found !== null) {
				setSlot(found);
				observer.disconnect();
			}
		});
		observer.observe(document.body, { childList: true, subtree: true });
		return () => observer.disconnect();
	}, [needed]);
	return slot;
}

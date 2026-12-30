// The Plugins page beside the rail. Roam draws Plugins as an app of its own, without the rail, and opens a plugin in
// the list's place. Here the coding app stands beside that page for its rail, its main area hidden, and the list stays
// beside an open plugin (plugins.module.css). Both come from Roam's registry of apps, and Roam's own page keeps its
// address and draws the plugin. On a phone that page stays as it is.

import { CodingApp } from "@earendil-works/pi-roam/v1/coding";
import {
	Apps,
	homePath,
	navigate,
	redirect,
	useNarrowViewport,
	usePageView,
	useRegistry,
} from "@earendil-works/pi-roam/v1/web";
import { PluginsApp } from "@earendil-works/pi-roam/v1/web/chrome";
import { useDrawnPage } from "@earendil-works/pi-roam/v1/web/kit";
import { useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import "./plugins.module.css";

/** An app at home, with nothing on its path. */
const HOME = { root: null, path: [], focus: null } as const;

/** Lives outside every app, for the page's life. */
export function PluginsBeside() {
	const page = useDrawnPage(usePageView());
	const narrow = useNarrowViewport();
	const piece = page.kind === "app" && page.app.id === PluginsApp && !narrow ? page.piece.join("/") : undefined;
	const shown = piece !== undefined;
	const [main, setMain] = useState<Element | null>(null);
	useLayoutEffect(() => setMain(shown ? document.querySelector("[data-frame] > main") : null), [shown]);
	if (!shown || main === null) return null;
	return createPortal(
		<>
			<Rail />
			{/* The Policy page belongs to Settings, not to the list. */}
			{piece === "policy" ? null : <List piece={piece} />}
		</>,
		main,
	);
}

/** The coding app at its Settings, which Plugins is opened from. What it opens replaces this page. */
function Rail() {
	const coding = useRegistry(Apps)?.byId.get(CodingApp)?.value;
	const shape = coding?.route;
	const route = useMemo(() => {
		const settings = shape?.parse(["~settings"]);
		if (shape === undefined || settings === undefined) return undefined;
		const to = (value: never, inner: readonly string[] = []) =>
			homePath([...shape.format(value), ...inner], CodingApp);
		return {
			...settings,
			go: (value: never, inner?: readonly string[]) => navigate(to(value, inner)),
			replace: (value: never, inner?: readonly string[]) => redirect(to(value, inner)),
		};
	}, [shape]);
	if (coding === undefined || route === undefined) return null;
	const Coding = coding.component;
	return (
		<div data-island-plugins="rail">
			<Coding {...HOME} route={route} />
		</div>
	);
}

/** The plugins' list, with the open plugin's row marked. */
function List({ piece }: { readonly piece: string }) {
	const plugins = useRegistry(Apps)?.byId.get(PluginsApp)?.value;
	const shape = plugins?.route;
	const list = useRef<HTMLDivElement>(null);
	const route = useMemo(() => {
		const start = shape?.parse([]);
		// The list changes no address itself: its rows are links.
		return start === undefined ? undefined : { ...start, go: () => {}, replace: () => {} };
	}, [shape]);
	useLayoutEffect(() => {
		const element = list.current;
		if (element === null) return;
		const mark = () => {
			for (const link of element.querySelectorAll<HTMLAnchorElement>("[data-chrome-plugins-list] a[href]")) {
				const at = decodeURIComponent(link.pathname).replace(/^\/-\//, "");
				link.toggleAttribute("data-island-shown", piece === at || piece.startsWith(`${at}/topic/`));
			}
		};
		mark();
		// The rows come once the plugins are read.
		const observer = new MutationObserver(mark);
		observer.observe(element, { childList: true, subtree: true });
		return () => observer.disconnect();
	}, [piece]);
	if (plugins === undefined || route === undefined) return null;
	const Plugins = plugins.component;
	return (
		<div data-island-plugins="list" data-open={piece === "" ? undefined : ""} ref={list}>
			<Plugins {...HOME} route={route} />
		</div>
	);
}

// Presents Pi Settings and Plugins pages as a centered floating modal dialog on desktop (showing only the main body,
// with a dimmed backdrop scrim, a top-right close button, and Escape / outside-click to return to the previous page).
// On standalone routes like Plugins where Pi Roam unmounts Coding, a lightweight read-only Coding rail sits behind the
// scrim so the background matches Settings.

import { CodingApp } from "@earendil-works/pi-roam/v1/coding";
import {
	Apps,
	homePath,
	navigate,
	redirect,
	useMessages,
	useNarrowViewport,
	usePageView,
	useRegistry,
} from "@earendil-works/pi-roam/v1/web";
import { PluginsApp } from "@earendil-works/pi-roam/v1/web/chrome";
import { useDrawnPage, useRoute } from "@earendil-works/pi-roam/v1/web/kit";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { createPortal } from "react-dom";
import { messages } from "./messages.ts";
import styles from "./modal-page.module.css";

const SETTINGS = "~settings";
const HOME = { root: null, path: [], focus: null } as const;
const MODAL_SELECTOR = {
	standalone: '[data-frame="app"][data-area="main"] > main',
	coding: '[data-coding-app="desktop"] [class*="_coding_belowTitleRow"] > :not([data-coding-title-row])',
} as const;

export function ModalPage() {
	const { t } = useMessages(messages);
	const narrow = useNarrowViewport();
	const page = useDrawnPage(usePageView());
	const route = useRoute();

	const isPlugins = page.kind === "app" && page.app.id === PluginsApp;
	const isCodingSettings = page.kind === "app" && page.app.id === CodingApp && page.piece[0] === SETTINGS;
	const isStandaloneSettings = route.kind === "target" && route.face.kind === "settings";

	const mode: "standalone" | "coding" | undefined = narrow
		? undefined
		: isCodingSettings
			? "coding"
			: isPlugins || isStandaloneSettings
				? "standalone"
				: undefined;

	const returnTo = useRef<string>(homePath([], CodingApp));

	// biome-ignore lint/correctness/useExhaustiveDependencies: update return URL whenever the active page changes.
	useEffect(() => {
		if (mode !== undefined) return;
		const asked = new URLSearchParams(window.location.search);
		asked.delete("modal");
		const qs = asked.toString();
		returnTo.current = qs === "" ? window.location.pathname : `${window.location.pathname}?${qs}`;
	}, [mode, page]);

	useLayoutEffect(() => {
		if (mode === undefined) {
			delete document.documentElement.dataset.islandModalPage;
			return;
		}
		document.documentElement.dataset.islandModalPage = mode;
		return () => {
			delete document.documentElement.dataset.islandModalPage;
		};
	}, [mode]);

	const close = useCallback(() => {
		navigate(returnTo.current);
	}, []);

	useEffect(() => {
		if (mode === undefined) return;
		const onKeyDown = (event: KeyboardEvent) => {
			if (event.key !== "Escape" || event.defaultPrevented) return;
			if (document.querySelector('[role="dialog"], [role="menu"], [data-popup-open]') !== null) return;
			event.preventDefault();
			close();
		};
		const onPointerDown = (event: PointerEvent) => {
			if (event.button !== 0 || !(event.target instanceof Element)) return;
			const modal = document.querySelector(MODAL_SELECTOR[mode]);
			if (modal === null || modal.contains(event.target)) return;
			if (event.target.closest('[data-island-modal-close], [role="dialog"], [role="menu"], [data-popup-open]'))
				return;
			if (document.querySelector('[role="dialog"], [role="menu"], [data-popup-open]') !== null) return;
			event.preventDefault();
			close();
		};
		window.addEventListener("keydown", onKeyDown);
		document.addEventListener("pointerdown", onPointerDown, true);
		return () => {
			window.removeEventListener("keydown", onKeyDown);
			document.removeEventListener("pointerdown", onPointerDown, true);
		};
	}, [mode, close]);

	if (mode === undefined) return null;

	const frame = mode === "standalone" ? document.querySelector('[data-frame="app"]') : null;

	return (
		<>
			{frame !== null ? createPortal(<BackgroundRail />, frame) : null}
			{createPortal(
				<button
					aria-label={t("close")}
					className={styles.close}
					data-island-modal-close=""
					onClick={close}
					title={t("close")}
					type="button"
				>
					<svg
						aria-hidden="true"
						fill="none"
						height="15"
						stroke="currentColor"
						strokeLinecap="round"
						strokeWidth="2"
						viewBox="0 0 24 24"
						width="15"
					>
						<path d="M18 6 6 18M6 6l12 12" />
					</svg>
				</button>,
				document.body,
			)}
		</>
	);
}

/** Keeps the Coding rail visible behind standalone modal pages (such as Plugins) so the background matches Settings. */
function BackgroundRail() {
	const coding = useRegistry(Apps)?.byId.get(CodingApp)?.value;
	const shape = coding?.route;
	const route = useMemo(() => {
		const settings = shape?.parse([SETTINGS]);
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
		<div aria-hidden="true" className={styles.bgRail} data-island-modal-bg="">
			<Coding {...HOME} route={route} />
		</div>
	);
}

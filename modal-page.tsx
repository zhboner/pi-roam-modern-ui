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

/** What the page behind the card still offers the keyboard. */
const BEHIND =
	'[data-coding-app="desktop"] [data-coding-sidebar], [data-coding-splitter], [data-coding-title-row], [data-frame="app"] > header';
const CLOSE_ID = "island-modal-close";
/** A dialog or menu open over the card, which then has Escape and the presses outside. */
const OVER = '[role="dialog"]:not([data-island-modal]), [role="menu"], [data-popup-open]';

/** Makes the page drawn as a card a dialog for the keyboard and assistive technology. Answers what undoes it. */
function holdDialog(mode: keyof typeof MODAL_SELECTOR): () => void {
	const opener = document.activeElement;
	const behind = new Set<Element>();
	let card: HTMLElement | undefined;
	const release = () => {
		for (const name of ["role", "aria-modal", "aria-label", "aria-owns", "tabindex", "data-island-modal"])
			card?.removeAttribute(name);
	};
	// Roam may draw the page after this starts, and another one as the person moves within Settings.
	const sync = () => {
		for (const element of document.querySelectorAll(BEHIND)) {
			if (behind.has(element)) continue;
			behind.add(element);
			element.toggleAttribute("inert", true);
		}
		const found = document.querySelector<HTMLElement>(MODAL_SELECTOR[mode]) ?? undefined;
		if (found === undefined) return;
		if (found !== card) {
			release();
			card = found;
			card.setAttribute("role", "dialog");
			card.setAttribute("aria-modal", "true");
			card.setAttribute("aria-owns", CLOSE_ID);
			card.tabIndex = -1;
			card.dataset.islandModal = "";
			const focused = document.activeElement;
			if (focused === null || focused === document.body || focused.closest("[inert]") !== null)
				card.focus({ preventScroll: true });
		}
		const title = card.querySelector("h1, h2")?.textContent ?? "";
		if (card.getAttribute("aria-label") !== title) card.setAttribute("aria-label", title);
	};
	sync();
	// The rail and a running session behind the card change all the time. Only new elements can be a part to hold, and
	// only a change in the card can be its title.
	const observer = new MutationObserver((records) => {
		const matters = records.some(
			({ target, addedNodes }) =>
				card?.contains(target) || [...addedNodes].some((node) => node.nodeType === Node.ELEMENT_NODE),
		);
		if (matters || card?.isConnected !== true) sync();
	});
	observer.observe(document.body, { childList: true, subtree: true });
	return () => {
		observer.disconnect();
		release();
		for (const element of behind) element.removeAttribute("inert");
		requestAnimationFrame(() => {
			const focused = document.activeElement;
			if (focused !== null && focused !== document.body) return;
			// The Plugins page draws the rail anew, so what opened it may be gone.
			const back =
				opener instanceof HTMLElement && opener !== document.body && opener.isConnected
					? opener
					: document.querySelector<HTMLElement>("[data-island-foot-settings]");
			back?.focus({ preventScroll: true });
		});
	};
}

/**
 * Shows `fade` while the card has more below. The card scrolls itself or holds what does. Finding that means measuring
 * everything in the card, so it is done as the card changes, and a scroll measures only what was found.
 */
function holdFade(mode: keyof typeof MODAL_SELECTOR, fade: HTMLElement): () => void {
	let frame = 0;
	let stale = true;
	let card: HTMLElement | null = null;
	let scrollers: HTMLElement[] = [];
	const tall = (element: HTMLElement) => card !== null && element.clientHeight > card.clientHeight / 2;
	const scrolls = (element: HTMLElement) => /auto|scroll/.test(getComputedStyle(element).overflowY);
	const check = () => {
		frame = 0;
		if (stale) {
			stale = false;
			card = document.querySelector<HTMLElement>(MODAL_SELECTOR[mode]);
			scrollers =
				card === null
					? []
					: [card, ...card.querySelectorAll<HTMLElement>("*")].filter(
							(element) => tall(element) && scrolls(element),
						);
		}
		const more = scrollers.some(
			(element) =>
				tall(element) && element.scrollHeight - element.clientHeight - element.scrollTop > 8 && scrolls(element),
		);
		fade.toggleAttribute("data-shown", more);
	};
	const later = () => {
		if (frame === 0) frame = requestAnimationFrame(check);
	};
	const remeasure = () => {
		stale = true;
		later();
	};
	const onScroll = ({ target }: Event) => {
		if (!(target instanceof HTMLElement) || !card?.contains(target)) return;
		// Styles alone may have made it scroll since the card was measured.
		if (!scrollers.includes(target)) scrollers.push(target);
		later();
	};
	check();
	// What changes behind the card leaves it as it is. Another card comes beside this one or in its place.
	const observer = new MutationObserver((records) => {
		if (stale) return;
		if (
			card?.isConnected !== true ||
			records.some(({ target }) => target === card?.parentElement || card?.contains(target))
		)
			remeasure();
	});
	observer.observe(document.body, { childList: true, subtree: true });
	document.addEventListener("scroll", onScroll, { capture: true, passive: true });
	window.addEventListener("resize", remeasure);
	return () => {
		cancelAnimationFrame(frame);
		observer.disconnect();
		document.removeEventListener("scroll", onScroll, { capture: true });
		window.removeEventListener("resize", remeasure);
	};
}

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

	useEffect(() => (mode === undefined ? undefined : holdDialog(mode)), [mode]);

	const fade = useRef<HTMLDivElement>(null);
	useEffect(() => (mode === undefined || fade.current === null ? undefined : holdFade(mode, fade.current)), [mode]);

	const close = useCallback(() => {
		navigate(returnTo.current);
	}, []);

	useEffect(() => {
		if (mode === undefined) return;
		const onKeyDown = (event: KeyboardEvent) => {
			if (event.key !== "Escape" || event.defaultPrevented) return;
			if (document.querySelector(OVER) !== null) return;
			event.preventDefault();
			close();
		};
		const onPointerDown = (event: PointerEvent) => {
			if (event.button !== 0 || !(event.target instanceof Element)) return;
			const modal = document.querySelector(MODAL_SELECTOR[mode]);
			if (modal === null || modal.contains(event.target)) return;
			if (event.target.closest("[data-island-modal-close]") !== null) return;
			if (document.querySelector(OVER) !== null) return;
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

	// The root isolates its layers: in it, what belongs to the card stays under the dropdowns and dialogs opened over the
	// card, which are beside the root in the body. In the body it would be over them.
	const root = document.getElementById("root") ?? document.body;
	const frame = mode === "standalone" ? document.querySelector('[data-frame="app"]') : null;

	return (
		<>
			{frame !== null ? createPortal(<BackgroundRail />, frame) : null}
			{createPortal(<div aria-hidden="true" className={styles.fade} ref={fade} />, root)}
			{createPortal(
				<button
					aria-label={t("close")}
					className={styles.close}
					data-island-modal-close=""
					id={CLOSE_ID}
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
				root,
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
		<div aria-hidden="true" className={styles.bgRail} data-island-modal-bg="" inert>
			<Coding {...HOME} route={route} />
		</div>
	);
}

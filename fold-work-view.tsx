// Folds a turn's work into one line once its answer is there. Roam draws an answer's foot only when the turn is over and
// the last letter shows, so the foot is what folds the rows above it. The line stands in the first folded row, and the
// rows stay in the page: Roam's list goes on measuring and drawing them.

import { ChevronRightIcon, useMessages } from "@earendil-works/pi-roam/v1/web";
import {
	PreferenceChoice,
	type PreferenceControlProps,
	usePreference,
} from "@earendil-works/pi-roam/v1/web/preferences";
import type { AnswerFootProps } from "@earendil-works/pi-roam/v1/web/transcript";
import { useLayoutEffect, useRef, useState } from "react";
import { createPortal, flushSync } from "react-dom";
import { FoldWork, type RowFacts, workBefore } from "./fold-work.ts";
import styles from "./fold-work-view.module.css";
import { messages } from "./messages.ts";
import { useHeldPreference } from "./preference-row.tsx";

/** What the reader opened or closed, by answer. A row drawn again after scrolling away keeps it. */
const choices = new Map<string, boolean>();

export function IslandAnswerFoot(props: AnswerFootProps) {
	const { BuiltIn, answer, arrived } = props;
	const folds = useHeldPreference(FoldWork) === true;
	return (
		<>
			<BuiltIn {...props} />
			{folds ? <Fold answer={answer.key} arrived={arrived} key={answer.key} /> : null}
		</>
	);
}

type Work = { readonly host: HTMLElement; readonly steps: number };

function Fold({ answer, arrived }: { readonly answer: string; readonly arrived: boolean }) {
	const { t } = useMessages(messages);
	const place = useRef<HTMLSpanElement>(null);
	const [open, setOpen] = useState(() => choices.get(answer) ?? false);
	const [work, setWork] = useState<Work>();
	const marked = useRef<readonly HTMLElement[]>([]);
	const mark = useRef("folded");

	useLayoutEffect(() => {
		mark.current = open ? "open" : "folded";
		for (const element of marked.current) element.dataset.islandWork = mark.current;
	}, [open]);

	useLayoutEffect(() => {
		const row = place.current?.closest<HTMLElement>("[data-row-key]");
		const list = row?.parentElement;
		if (!row || !list) return;
		// Someone reading further up keeps what they are reading.
		if (arrived && !choices.has(answer) && isAway(row)) {
			choices.set(answer, true);
			mark.current = "open";
			setOpen(true);
		}
		const host = document.createElement("div");
		host.dataset.islandFold = "";
		const update = () => {
			const next = row.nextElementSibling;
			const rows = workBefore(rowsAbove(row), next instanceof HTMLElement ? factsOf(next) : undefined);
			const elements = rows.map((each) => each.element);
			for (const element of marked.current) if (!elements.includes(element)) delete element.dataset.islandWork;
			for (const element of elements) element.dataset.islandWork = mark.current;
			marked.current = elements;
			const first = elements[0];
			if (first === undefined) host.remove();
			else if (host.parentElement !== first) first.prepend(host);
			const steps = elements.reduce((sum, element) => sum + stepsOf(element), 0);
			setWork((now) => {
				if (first === undefined) return undefined;
				return now?.host === host && now.steps === steps ? now : { host, steps };
			});
		};
		update();
		// Earlier rows load above, and a stop can come in below.
		const observer = new MutationObserver(update);
		observer.observe(list, { childList: true });
		return () => {
			observer.disconnect();
			for (const element of marked.current) delete element.dataset.islandWork;
			host.remove();
		};
	}, [answer, arrived]);

	const toggle = () => {
		const scroller = work?.host.closest<HTMLElement>("[data-transcript-scroller]");
		const top = work?.host.getBoundingClientRect().top ?? 0;
		choices.set(answer, !open);
		flushSync(() => setOpen(!open));
		if (!work || !scroller) return;
		// At its end Roam's list would follow the end and carry the line away. A wheel step tells it the reader moves.
		scroller.dispatchEvent(new WheelEvent("wheel", { deltaY: open ? 1 : -1 }));
		const moved = work.host.getBoundingClientRect().top - top;
		if (Math.abs(moved) >= 1) scroller.scrollTop += moved;
	};

	return (
		<>
			<span hidden ref={place} />
			{work === undefined
				? null
				: createPortal(
						<button aria-expanded={open} className={styles.line} onClick={toggle} type="button">
							{work.steps === 0 ? t("work") : t("workSteps", work.steps)}
							<ChevronRightIcon />
						</button>,
						work.host,
					)}
		</>
	);
}

type DrawnRow = RowFacts & { readonly element: HTMLElement };

function factsOf(element: HTMLElement): DrawnRow {
	const answer = element.querySelector<HTMLElement>(":scope > [data-transcript-answer]");
	return { element, key: element.dataset.rowKey ?? "", answer: answer?.dataset.transcriptAnswer };
}

/** The drawn rows above `row`, the nearest first. */
function* rowsAbove(row: Element): Generator<DrawnRow> {
	for (let at = row.previousElementSibling; at !== null; at = at.previousElementSibling)
		if (at instanceof HTMLElement) yield factsOf(at);
}

/** How many steps a row stands for. A run's line says it in its summary, and a note is none. */
function stepsOf(row: HTMLElement): number {
	if (row.querySelector("[data-transcript-activity]") === null)
		return /^(th|s):/.test(row.dataset.rowKey ?? "") ? 1 : 0;
	const said = row.querySelector('[class*="rows-module_extra"], [class*="_extra"]')?.textContent;
	return Number(said?.match(/\d+/)?.[0] ?? 0);
}

/** Whether the reader has left the end of the conversation: Roam then offers the way back to it. */
function isAway(row: Element): boolean {
	const list = row.closest("[data-transcript-scroller]")?.parentElement;
	return list?.querySelector("[data-transcript-to-end][data-shown]") != null;
}

/** The setting's row: on or off. */
export function FoldWorkPicker(named: PreferenceControlProps) {
	const { t } = useMessages(messages);
	const [folds, set] = usePreference(FoldWork);
	return (
		<PreferenceChoice
			onPick={(value, ctx) => set(value === "on", ctx)}
			options={[
				{ value: "on", label: t("foldWorkOn") },
				{ value: "off", label: t("foldWorkOff") },
			]}
			value={folds ? "on" : "off"}
			{...named}
		/>
	);
}

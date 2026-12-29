// The conversation's text size on the page: what applies it, and its row in the person's Preferences.

import { ErrorLine, useMessages } from "@earendil-works/pi-roam/v1/web";
import type { PreferenceControlProps } from "@earendil-works/pi-roam/v1/web/preferences";
import { useLayoutEffect, useState } from "react";
import { messages } from "./messages.ts";
import rowStyles from "./preference-row.module.css";
import { useHeldPreference, usePreviewedPreference } from "./preference-row.tsx";
import { REMEMBERED_TEXT_SIZE, TEXT_SIZE_MAX, TEXT_SIZE_MIN, TextSize } from "./text-size.ts";
import styles from "./text-size-view.module.css";

/** Shows the conversation in `size` on the whole page. */
function showTextSize(size: number): void {
	document.documentElement.style.setProperty("--island-text-size", String(size));
}

/** Keeps the page in the person's size. Until the preference answers, the page stays as the head script painted it. */
export function TextSizeHold() {
	const size = useHeldPreference(TextSize);
	useLayoutEffect(() => {
		if (size === undefined) return;
		showTextSize(size);
		try {
			localStorage.setItem(REMEMBERED_TEXT_SIZE, JSON.stringify(size));
		} catch {
			// Storage full or refused: the next page starts in the default size.
		}
	}, [size]);
	return null;
}

const inRange = (size: number) => Math.min(TEXT_SIZE_MAX, Math.max(TEXT_SIZE_MIN, Math.round(size)));

/** The size's row: a number to type or step. */
export function TextSizePicker({ label, description }: PreferenceControlProps) {
	const { t } = useMessages(messages);
	const { value, pick, error } = usePreviewedPreference(TextSize, showTextSize);
	// What is in the field while it is typed, such as the "1" of "16".
	const [typed, setTyped] = useState<string>();
	const type = (text: string) => {
		setTyped(text);
		const size = Number(text);
		if (size !== value && size === inRange(size)) pick(size);
	};
	const leave = () => {
		if (typed === undefined) return;
		setTyped(undefined);
		const size = typed.trim() === "" ? value : inRange(Number(typed));
		if (size !== value) pick(size);
	};
	const step = (by: number) => {
		setTyped(undefined);
		pick(inRange(value + by));
	};
	return (
		<li className={rowStyles.row}>
			<span className={rowStyles.label}>
				{label}
				{description === undefined ? null : <span className={rowStyles.description}>{description}</span>}
			</span>
			<div className={styles.stepper}>
				<button aria-label={t("smaller")} disabled={value <= TEXT_SIZE_MIN} onClick={() => step(-1)} type="button">
					−
				</button>
				<input
					aria-label={label}
					max={TEXT_SIZE_MAX}
					min={TEXT_SIZE_MIN}
					onBlur={leave}
					onChange={(event) => type(event.currentTarget.value)}
					onClick={(event) => event.currentTarget.select()}
					onKeyDown={(event) => {
						if (event.key === "Enter") leave();
					}}
					type="number"
					value={typed ?? value}
				/>
				<button aria-label={t("larger")} disabled={value >= TEXT_SIZE_MAX} onClick={() => step(1)} type="button">
					+
				</button>
			</div>
			<ErrorLine text={error} />
		</li>
	);
}

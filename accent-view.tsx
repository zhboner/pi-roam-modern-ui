// The accent on the page: what applies it, and its row in the person's Preferences.

import { MyPreferences, readPreferenceValue } from "@earendil-works/pi-roam/v1/preferences";
import { ErrorLine, useAction, useHeld, useMessages } from "@earendil-works/pi-roam/v1/web";
import { type PreferenceControlProps, usePreference } from "@earendil-works/pi-roam/v1/web/preferences";
import { type CSSProperties, useId, useLayoutEffect, useState } from "react";
import { Accent, type AccentChoice, accentLook, PALETTES, PRESETS, REMEMBERED_ACCENT } from "./accent.ts";
import styles from "./accent-view.module.css";
import { messages } from "./messages.ts";

/** Shows `accent` on the whole page. */
function showAccent(accent: AccentChoice): void {
	const root = document.documentElement;
	const look = accentLook(accent);
	root.style.setProperty("--island-hue", String(look.hue));
	root.style.setProperty("--island-chroma", String(look.chroma));
	root.toggleAttribute("data-island-bright", look.bright);
	if (look.palette === undefined) delete root.dataset.islandPalette;
	else root.dataset.islandPalette = look.palette;
}

/**
 * Keeps the page in the person's accent. Until the preference answers, the page stays as the head script painted it.
 */
export function AccentHold() {
	const hold = useHeld(MyPreferences, { key: Accent.name }, ["current"]);
	const current = hold.kind === "ready" ? hold.held.data.current : undefined;
	const accent = current === undefined ? undefined : readPreferenceValue(Accent, current);
	useLayoutEffect(() => {
		if (accent === undefined) return;
		showAccent(accent);
		try {
			localStorage.setItem(REMEMBERED_ACCENT, JSON.stringify(accentLook(accent)));
		} catch {
			// Storage full or refused: the next page starts in the default accent.
		}
	}, [accent]);
	return null;
}

/** The accent's row: a swatch per preset, one per palette, and a slider for any other hue that shows on the page as it moves. */
export function AccentPicker({ label, description }: PreferenceControlProps) {
	const { t } = useMessages(messages);
	const [saved, set] = usePreference(Accent);
	const [draft, setDraft] = useState<AccentChoice>();
	const action = useAction();
	const id = useId();
	const accent = draft ?? saved;
	const save = async (next: AccentChoice) => {
		if (next !== saved) {
			const result = await action.overlap((ctx) => set(next, ctx));
			if (result.kind === "failed") showAccent(saved);
		}
		setDraft(undefined);
	};
	const pick = (next: AccentChoice) => {
		setDraft(next);
		showAccent(next);
		void save(next);
	};
	return (
		<li className={styles.row} data-island-accent={accent}>
			<span className={styles.label} id={id}>
				{label}
				{description === undefined ? null : <span className={styles.description}>{description}</span>}
			</span>
			<div aria-labelledby={id} className={styles.swatches} role="radiogroup">
				{PRESETS.map((preset) => (
					<input
						aria-label={t(preset.name)}
						checked={preset.hue === accent}
						className={styles.swatch}
						key={preset.name}
						name={id}
						onChange={() => pick(preset.hue)}
						style={swatchStyle(preset.hue)}
						title={t(preset.name)}
						type="radio"
					/>
				))}
				{PALETTES.map(({ name }) => (
					<input
						aria-label={t(name)}
						checked={accent === name}
						className={`${styles.swatch} ${styles[name]}`}
						key={name}
						name={id}
						onChange={() => pick(name)}
						title={t(name)}
						type="radio"
					/>
				))}
			</div>
			<input
				aria-label={t("hue")}
				className={styles.hue}
				max={359}
				min={0}
				onBlur={(event) => void save(event.currentTarget.valueAsNumber)}
				onChange={(event) => {
					const next = event.currentTarget.valueAsNumber;
					setDraft(next);
					showAccent(next);
				}}
				onKeyUp={(event) => void save(event.currentTarget.valueAsNumber)}
				onPointerUp={(event) => void save(event.currentTarget.valueAsNumber)}
				title={t("hue")}
				type="range"
				value={accentLook(accent).hue}
			/>
			<ErrorLine text={action.error} />
		</li>
	);
}

/** A swatch in the fill its hue gives in the light theme. */
function swatchStyle(hue: number): CSSProperties {
	const { chroma, bright } = accentLook(hue);
	return { backgroundColor: `oklch(${bright ? 0.83 : 0.6} ${chroma} ${hue})` };
}

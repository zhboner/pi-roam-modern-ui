// What the plugin's rows in the person's Preferences share.

import type { JsonValue, Preference } from "@earendil-works/pi-roam/v1";
import { MyPreferences, readPreferenceValue } from "@earendil-works/pi-roam/v1/preferences";
import { useAction, useHeld } from "@earendil-works/pi-roam/v1/web";
import { usePreference } from "@earendil-works/pi-roam/v1/web/preferences";
import { useState } from "react";

/** The person's value of `preference` for a page hold: undefined until the preference answers. */
export function useHeldPreference<T extends JsonValue>(preference: Preference<T>): T | undefined {
	const hold = useHeld(MyPreferences, { key: preference.name }, ["current"]);
	const current = hold.kind === "ready" ? hold.held.data.current : undefined;
	return current === undefined ? undefined : readPreferenceValue(preference, current);
}

/**
 * The value a row shows. `preview` puts one on the page with `show`, and `saveDraft` saves what was previewed, if anything
 * was. `pick` does both. A save that fails goes back to the saved value.
 */
export function usePreviewedPreference<T extends JsonValue>(preference: Preference<T>, show: (value: T) => void) {
	const [saved, set] = usePreference(preference);
	const [draft, setDraft] = useState<T>();
	const action = useAction();
	const preview = (next: T) => {
		setDraft(() => next);
		show(next);
	};
	const save = async (next: T) => {
		const result = await action.overlap((ctx) => set(next, ctx));
		if (result.kind === "failed") show(saved);
		// A newer pick keeps its draft until its own save is through.
		setDraft((current) => (current === next ? undefined : current));
	};
	const saveDraft = () => {
		if (draft !== undefined) void save(draft);
	};
	const pick = (next: T) => {
		preview(next);
		void save(next);
	};
	return { value: draft ?? saved, preview, saveDraft, pick, error: action.error };
}

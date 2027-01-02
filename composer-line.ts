// The message field is one line until the person writes in it, then it has its whole size (island.module.css). On a
// phone it opens with the focus. On a desktop Roam puts the focus there by itself as a conversation opens, so there it
// takes more: a press in the field, or something written. Sent or left, it is one line again.

import { useEffect } from "react";

const FIELD = "[data-composer-field]";
const MESSAGE = "[data-message]";
const OPEN = "data-island-open";
/** Roam's own mark on a field with nothing in it. */
const EMPTY = "data-empty";

const MOVE = { duration: 220, easing: "cubic-bezier(0.22, 1, 0.36, 1)" } as const;

/** What moves to another place as the field opens: the words and each button. */
const partsOf = (field: HTMLElement) =>
	[
		...field.querySelectorAll<HTMLElement>(
			'[class*="composer-module_scroll_"], [class*="composer-module_controls"] > *',
		),
	].filter((part) => part.offsetHeight > 0);

/** The field's height and its parts' places, seen from its lower left corner, which stays where it is. */
function shapeOf(field: HTMLElement) {
	const { left, bottom, height } = field.getBoundingClientRect();
	const places = new Map(
		partsOf(field).map((part) => {
			const box = part.getBoundingClientRect();
			return [part, { x: box.left - left, y: box.top - bottom }];
		}),
	);
	return { height, radius: getComputedStyle(field).borderRadius, places };
}

const moving = new WeakMap<HTMLElement, () => void>();

/** Makes `change` to the field, and lets it and its parts go to their new places from where they are. */
function move(field: HTMLElement, change: () => void): void {
	const before = shapeOf(field);
	moving.get(field)?.();
	change();
	if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
	const after = shapeOf(field);
	if (Math.abs(after.height - before.height) < 1) return;
	field.dataset.islandMoves = "";
	const sizes = (shape: typeof before) => ({ blockSize: `${shape.height}px`, borderRadius: shape.radius });
	const animations = [field.animate([sizes(before), sizes(after)], MOVE)];
	for (const [part, to] of after.places) {
		const from = before.places.get(part);
		if (from === undefined) continue;
		const translate = `${from.x - to.x}px ${from.y - to.y}px`;
		animations.push(part.animate([{ translate }, { translate: "0 0" }], MOVE));
	}
	const stop = () => {
		for (const animation of animations) animation.cancel();
		delete field.dataset.islandMoves;
		moving.delete(field);
	};
	moving.set(field, stop);
	animations[0]!.finished.then(stop, () => {});
}

/** Opens and closes the page's message fields from now on. Answers how to stop. */
export function followFields(): () => void {
	const phone = matchMedia("(width < 48rem)");
	/** The fields the person has pressed or written in since they came to them. */
	const active = new WeakSet<HTMLElement>();
	/** Whether the last thing done may have sent the message. Else an empty field was emptied by hand. */
	let sends = false;
	/** A press is under way. Nothing may move under it, or its click is lost. */
	let pressing = false;
	let frame = 0;

	const fieldOf = (target: EventTarget | null) =>
		target instanceof Element ? target.closest<HTMLElement>(FIELD) : null;
	const isOpen = (field: HTMLElement) => {
		const at = document.activeElement;
		if (at?.matches(MESSAGE) && field.contains(at))
			return phone.matches || active.has(field) || !field.hasAttribute(EMPTY);
		if (phone.matches || !field.hasAttribute(OPEN)) return false;
		// At the composer's own buttons, or in a menu of theirs, the person is still writing.
		const composer = field.closest("[data-composer]") ?? field;
		return composer.contains(at) || composer.querySelector('[aria-expanded="true"]') !== null;
	};
	const settle = () => {
		cancelAnimationFrame(frame);
		for (const field of document.querySelectorAll<HTMLElement>(FIELD)) {
			const open = isOpen(field);
			if (!open && !field.contains(document.activeElement)) active.delete(field);
			if (open === field.hasAttribute(OPEN)) continue;
			const change = () => field.toggleAttribute(OPEN, open);
			if (phone.matches) change();
			else move(field, change);
		}
	};
	const later = () => {
		cancelAnimationFrame(frame);
		if (!pressing || phone.matches) frame = requestAnimationFrame(settle);
	};

	const onFocusIn = (event: FocusEvent) => {
		if (fieldOf(event.target) !== null) settle();
		else later();
	};
	const onPointerDown = () => {
		pressing = true;
	};
	const onPointerEnd = () => {
		pressing = false;
		// The click comes right after this.
		setTimeout(later);
	};
	const onClick = (event: MouseEvent) => {
		sends = true;
		const field = fieldOf(event.target);
		if (field === null || (event.target as Element).closest("button") !== null) return;
		if (!field.querySelector(MESSAGE)?.matches(":focus")) return;
		active.add(field);
		settle();
	};
	const onKeyDown = (event: KeyboardEvent) => {
		sends = event.key === "Enter";
	};
	const written = new MutationObserver((records) => {
		for (const { target } of records) {
			if (!(target instanceof HTMLElement) || !target.matches(FIELD)) continue;
			if (!target.hasAttribute(EMPTY)) active.add(target);
			else if (sends) active.delete(target);
		}
		if (!pressing) settle();
	});

	const options = { capture: true } as const;
	document.addEventListener("focusin", onFocusIn, options);
	document.addEventListener("focusout", later, options);
	document.addEventListener("pointerdown", onPointerDown, options);
	document.addEventListener("pointerup", onPointerEnd, options);
	document.addEventListener("pointercancel", onPointerEnd, options);
	document.addEventListener("click", onClick, options);
	document.addEventListener("keydown", onKeyDown, options);
	phone.addEventListener("change", settle);
	written.observe(document.body, { attributeFilter: [EMPTY], subtree: true });
	settle();
	return () => {
		cancelAnimationFrame(frame);
		document.removeEventListener("focusin", onFocusIn, options);
		document.removeEventListener("focusout", later, options);
		document.removeEventListener("pointerdown", onPointerDown, options);
		document.removeEventListener("pointerup", onPointerEnd, options);
		document.removeEventListener("pointercancel", onPointerEnd, options);
		document.removeEventListener("click", onClick, options);
		document.removeEventListener("keydown", onKeyDown, options);
		phone.removeEventListener("change", settle);
		written.disconnect();
	};
}

export function ComposerLine() {
	useEffect(followFields, []);
	return null;
}

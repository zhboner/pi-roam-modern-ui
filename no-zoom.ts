// Keeps an iPhone from zooming the page in when a field with text under 16px is tapped, whichever plugin draws it.

/**
 * Runs in the page's head. Only iOS knows `-webkit-touch-callout`. Elsewhere no field zooms the page, and the limit
 * would take the person's own zoom away.
 */
export const NO_ZOOM_HEAD_SCRIPT = `(() => {
	if (!CSS.supports("-webkit-touch-callout", "none")) return;
	const viewport = document.querySelector('meta[name="viewport"]');
	if (viewport && !/maximum-scale/.test(viewport.content)) viewport.content += ", maximum-scale=1";
})();`;

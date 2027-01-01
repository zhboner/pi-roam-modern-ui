// What check-plugins.ts looks for, as pure functions over source text: token names Roam does not have, colours and sizes
// written out, controls drawn by hand, and rules of third-party.module.css that no longer find their plugin.

export type Kind = "token" | "color" | "radius" | "font-size" | "control" | "rule";

export interface Finding {
	readonly kind: Kind;
	readonly file: string;
	readonly line: number;
	/** What was found, without its line, so a finding stays the same one when lines move. */
	readonly text: string;
}

export interface Source {
	readonly file: string;
	readonly text: string;
}

const TOKEN = "--(?:semantic|primitive|component)-[a-zA-Z0-9-]+";

const blank = (text: string) => text.replace(/[^\n]/g, " ");

/** The text with its comments blanked, every line kept where it was. */
export function withoutComments({ file, text }: Source): string {
	const blocks = text.replace(/\/\*[\s\S]*?\*\/|<!--[\s\S]*?-->/g, blank);
	return file.endsWith(".css") ? blocks : blocks.replace(/^[ \t]*\/\/.*$/gm, blank);
}

/** The custom properties the text declares. */
export function declared(text: string): Set<string> {
	return new Set([...text.matchAll(/(?<![\w-])(--[a-zA-Z0-9-]+)["']?\s*:/g)].map((match) => match[1] as string));
}

/** The tokens the text reads. A name put together in code (`var(--semantic-size-${size})`) is left out. */
export function tokensRead(text: string): { name: string; at: number; fallback: boolean }[] {
	return [...text.matchAll(new RegExp(`var\\(\\s*(${TOKEN})(?![\\w-]|\\$\\{)(\\s*,)?`, "g"))].map((match) => ({
		name: match[1] as string,
		at: match.index,
		fallback: match[2] !== undefined,
	}));
}

/** The text with every `var(…)` blanked, its fallback too: a colour there shows only where the token is missing. */
function withoutVars(text: string): string {
	let out = text;
	for (let at = out.indexOf("var("); at !== -1; at = out.indexOf("var(", at + 4)) {
		let depth = 0;
		let end = at + 3;
		for (; end < out.length; end++) {
			if (out[end] === "(") depth++;
			else if (out[end] === ")" && --depth === 0) break;
		}
		out = out.slice(0, at) + blank(out.slice(at, end + 1)) + out.slice(end + 1);
	}
	return out;
}

const COLOR =
	/#(?:[0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{3,4})\b|\b(?:rgb|hsl|oklch|oklab|lab|lch)a?\((?!\s*from\b)/;
const COLOR_NAME =
	/^(?:--|color|background|border|outline|fill|stroke|boxShadow|box-shadow|textShadow|text-shadow|text-decoration|textDecoration|accent|caret)/;
const LENGTH = /(?<![\w.-])(\d*\.?\d+)(px|rem|pt)\b/g;

/** Whether a length is a size of its own: a hairline's rounding and a pill's are the same in every theme. */
function ownRadius(value: string, bare: boolean): boolean {
	const pixels = [...value.matchAll(LENGTH)].map((match) => Number(match[1]) * (match[2] === "rem" ? 16 : 1));
	if (bare && /^\d+$/.test(value)) pixels.push(Number(value));
	return pixels.some((size) => size > 2 && size < 99);
}

function styleKind(name: string, value: string, bare: boolean): Kind | undefined {
	if (/radius$/i.test(name)) return ownRadius(value, bare) ? "radius" : undefined;
	if (name === "font-size" || name === "fontSize" || name === "font") {
		return value.search(LENGTH) !== -1 || (bare && /^\d+(\.\d+)?$/.test(value)) ? "font-size" : undefined;
	}
	return COLOR_NAME.test(name) && COLOR.test(value) ? "color" : undefined;
}

/**
 * What a plugin's file does beside the theme. `known` are the tokens Roam or the plugin itself has, `mapped` those the
 * theme gives a value although Roam has none.
 */
export function scan(source: Source, known: ReadonlySet<string>, mapped: ReadonlySet<string>): Finding[] {
	const text = withoutComments(source);
	const findings: { kind: Kind; at: number; text: string }[] = [];
	for (const { name, at, fallback } of tokensRead(text)) {
		if (known.has(name)) continue;
		const now = mapped.has(name)
			? "the theme maps it"
			: fallback
				? "its fallback shows"
				: "the declaration is dropped";
		findings.push({ kind: "token", at, text: `${name} (${now})` });
	}

	const css = source.file.endsWith(".css");
	const plain = withoutVars(text);
	// In CSS a value runs to its `;`. In code it may also be a property of a style object, or an attribute.
	const declarations = css
		? /(?<![\w-])([a-zA-Z-]+)\s*:\s*([^;{}]+)(?=[;}])/g
		: /(?<![\w-])([a-zA-Z-]+)["']?\s*(?::|=(?![=>]))\s*\{?\s*("[^"\n]*"|'[^'\n]*'|[^;,{}\n]+)/g;
	for (const match of plain.matchAll(declarations)) {
		const name = match[1] as string;
		const value = (match[2] as string)
			.trim()
			.replace(/^["']|["']$/g, "")
			.replace(/\s+/g, " ");
		const kind = styleKind(name, value, !css);
		if (kind) findings.push({ kind, at: match.index, text: `${name}: ${value.slice(0, 80)}` });
	}

	if (/\.(tsx|vue)$/.test(source.file)) {
		// A hidden field and a file chooser have no look of their own.
		for (const match of text.matchAll(/<(button|input|select|textarea)\b(?![^<]{0,300}?\btype="(?:hidden|file)")/g)) {
			findings.push({ kind: "control", at: match.index, text: `<${match[1]}>` });
		}
	}
	return findings
		.sort((a, b) => a.at - b.at)
		.map(({ kind, at, text: found }) => ({ kind, file: source.file, line: lineAt(text, at), text: found }));
}

const lineAt = (text: string, at: number) => text.slice(0, at).split("\n").length;

/** The class names a plugin's CSS modules get on the page, as Roam builds them. */
function builtClasses(sources: readonly Source[]): string[] {
	return sources
		.filter(({ file }) => file.endsWith(".module.css"))
		.flatMap((source) => {
			const base = (source.file.split("/").at(-1) as string)
				.replace(/\.module\.css$/, "")
				.replace(/[^a-zA-Z0-9]/g, "_");
			const names = withoutComments(source).matchAll(/\.(-?[a-zA-Z_][\w-]*)/g);
			return [...names].map((match) => `chord_00000000_${base}_${match[1]}`);
		});
}

/** One plugin's part of third-party.module.css: from its heading (`---- its.name`) to the next. */
export interface Block {
	readonly plugin: string;
	readonly line: number;
	readonly text: string;
}

export function blocks(text: string): Block[] {
	const heads = [...text.matchAll(/\/\* ---- ([\w-]+(?:\.[\w-]+)+)/g)];
	return heads.map((head, index) => ({
		plugin: head[1] as string,
		line: lineAt(text, head.index),
		text: text.slice(head.index, heads[index + 1]?.index),
	}));
}

/**
 * The parts of a block's selectors its plugin no longer has. `roam` is the text in which Elanor's classes and
 * Roam's own `data-` attributes are found.
 */
export function staleRules(block: Block, file: string, sources: readonly Source[], roam: string): Finding[] {
	const classes = builtClasses(sources);
	const text = withoutComments({ file, text: block.text });
	const own = sources.map((source) => source.text).join("\n");
	const stale: Finding[] = [];
	const check = (pattern: RegExp, found: (name: string) => boolean) => {
		for (const match of text.matchAll(pattern)) {
			if (found(match[1] as string)) continue;
			stale.push({ kind: "rule", file, line: block.line + lineAt(text, match.index) - 1, text: match[0] });
		}
	};
	const attribute = (name: string) => {
		const whole = new RegExp(`(?<![\\w-])${name}(?![\\w-])`);
		return whole.test(own) || whole.test(roam);
	};
	check(/\[class\*="([^"]+)"\]/g, (part) => classes.some((name) => name.includes(part)) || roam.includes(part));
	check(/\[(data-[\w-]+)[^\]]*\]/g, attribute);
	check(/\[data-coding-view\^="side:([^"]+)"\]/g, (part) => `${block.plugin}.`.startsWith(part));
	check(/::highlight\(([\w-]+)\)/g, (name) => own.includes(name));
	return stale.sort((a, b) => a.line - b.line);
}

const keyOf = (finding: Finding) => `${finding.kind}\t${finding.file}\t${finding.text}`;

/** What was accepted: how often each finding was there. */
export type Accepted = Readonly<Record<string, number>>;

export function accept(findings: readonly Finding[]): Accepted {
	const counts: Record<string, number> = {};
	for (const finding of findings) counts[keyOf(finding)] = (counts[keyOf(finding)] ?? 0) + 1;
	return counts;
}

/** The findings beyond those accepted, whatever lines they are on now. */
export function beyond(findings: readonly Finding[], accepted: Accepted): Finding[] {
	const left = { ...accepted };
	return findings.filter((finding) => {
		const count = left[keyOf(finding)] ?? 0;
		left[keyOf(finding)] = count - 1;
		return count <= 0;
	});
}

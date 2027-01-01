// Finds where the plugins of the Pi on this machine leave the theme. It reads files and changes none of theirs.
//
//   npm run check:plugins                 what is new since it was last accepted, in the plugins that are on
//   npm run check:plugins -- <name…>      only these plugins, also ones that are off
//   npm run check:plugins -- --all        everything, also what was accepted
//   npm run check:plugins -- --accept     accept everything found now
//
// Exits 1 when something is new, 2 when it could not look.

import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, readFileSync, realpathSync, statSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { delimiter, dirname, join, relative } from "node:path";
import { parseArgs } from "node:util";
import {
	type Accepted,
	accept,
	beyond,
	blocks,
	declared,
	type Finding,
	type Source,
	scan,
	staleRules,
} from "./plugin-styles.ts";

const ROOT = dirname(import.meta.dirname);
const THEME = "pi-roam-theme-island";
const RULES = "third-party.module.css";
const STATE = join(process.env.XDG_STATE_HOME || join(homedir(), ".local/state"), THEME, "accepted-plugin-styles.json");

const SKIPPED_FOLDERS = /^(node_modules|dist|build|vendor|tests?|docs|demo|fixtures|coverage|\..*)$/;
const GENERATED = /\.(generated|min)\.[a-z]+$/;

function stop(message: string): never {
	console.error(message);
	process.exit(2);
}

/** The `pi-roam` command: on the path, or where its installer links it. npm puts this repository's own first. */
function command(): string {
	const folders = (process.env.PATH ?? "").split(delimiter).filter((folder) => !folder.includes("node_modules"));
	const found = [...folders, join(homedir(), ".local/bin")].map((folder) => join(folder, "pi-roam")).find(existsSync);
	return found ?? stop("pi-roam is not on the path.");
}

const roam = command();

function ask(...args: string[]): string {
	try {
		return execFileSync(roam, args, { encoding: "utf8", maxBuffer: 1 << 26 });
	} catch (error) {
		return stop(`pi-roam ${args.join(" ")} failed: ${error instanceof Error ? error.message : error}`);
	}
}

/** The packages of the Roam that runs: its tokens and its own plugins. */
function packages(): string {
	const build = dirname(dirname(realpathSync(roam)));
	const places = [join(build, "../../current"), build, ROOT].map((place) =>
		join(place, "node_modules/@earendil-works"),
	);
	return (
		places.find((place) => existsSync(join(place, "design-tokens"))) ?? stop("Roam's design tokens were not found.")
	);
}

/** What a plugin brings to the page: `web.tsx` and the files it imports, also those beside the plugin's folder. */
function read(folder: string): Source[] {
	const found = new Map<string, string>();
	const visit = (path: string) => {
		if (found.has(path) || !/\.(css|tsx?|vue)$/.test(path) || GENERATED.test(path)) return;
		const text = readFileSync(path, "utf8");
		found.set(path, text);
		for (const match of text.matchAll(/(?:\bfrom|\bimport|@import)\s*\(?\s*["'](\.[^"']+)["']/g)) {
			const target = join(dirname(path), match[1] as string);
			const places = [
				target,
				`${target}.ts`,
				`${target}.tsx`,
				target.replace(/\.js(x?)$/, ".ts$1"),
				join(target, "index.ts"),
			];
			const file = places.find((place) => statSync(place, { throwIfNoEntry: false })?.isFile());
			if (file) visit(file);
		}
	};
	for (const entry of ["web.tsx", "web.ts"]) if (existsSync(join(folder, entry))) visit(join(folder, entry));
	return [...found].map(([path, text]) => ({ file: relative(folder, path), text }));
}

/** The folders of a source's plugins, by name. */
function pluginFolders(folder: string, found = new Map<string, string>()): Map<string, string> {
	const manifest = join(folder, "plugin.json");
	if (existsSync(manifest)) found.set(JSON.parse(readFileSync(manifest, "utf8")).name, folder);
	for (const entry of readdirSync(folder, { withFileTypes: true })) {
		if (entry.isDirectory() && !SKIPPED_FOLDERS.test(entry.name)) pluginFolders(join(folder, entry.name), found);
	}
	return found;
}

interface Plugin {
	readonly name: string;
	readonly origin: string;
	readonly switch: null | { readonly kind: string; readonly on?: boolean };
}

const { values: options, positionals: names } = parseArgs({
	allowPositionals: true,
	options: { all: { type: "boolean" }, accept: { type: "boolean" } },
});

const plugins = (JSON.parse(ask("plugin", "list", "--json")).plugins as Plugin[]).filter(
	({ origin }) => origin !== "earendil",
);
const links = ask("paths").match(/^sources\s+(.+)$/m)?.[1] ?? stop("pi-roam paths names no sources folder.");
const folders = new Map<string, string>();
for (const source of JSON.parse(ask("plugin", "sources", "--json")).sources as { repository: string }[]) {
	const link = join(links, source.repository);
	if (existsSync(link)) for (const [name, folder] of pluginFolders(realpathSync(link))) folders.set(name, folder);
}

for (const name of names) if (!plugins.some((plugin) => plugin.name === name)) stop(`No plugin is named ${name}.`);
const chosen = plugins.filter((plugin) =>
	names.length > 0 ? names.includes(plugin.name) : plugin.switch?.kind === "required" || plugin.switch?.on === true,
);

const base = packages();
const roamStyles = [
	"design-tokens/dist/pi/tokens.css",
	"elanor-react/dist/elanor.min.css",
	"elanor-markdown/dist/markdown.css",
	"pi-roam/src/web/page.css",
]
	.map((file) => readFileSync(join(base, file), "utf8"))
	.join("\n");
const roamTokens = declared(roamStyles);
const themeTokens = declared(readFileSync(join(ROOT, "theme.module.css"), "utf8"));
const mapped = new Set(
	[...themeTokens].filter((name) => /^--(semantic|primitive|component)-/.test(name) && !roamTokens.has(name)),
);

const sources = new Map<string, Source[]>();
function sourcesOf(name: string): Source[] | undefined {
	const folder = folders.get(name);
	if (folder && !sources.has(name)) sources.set(name, read(folder));
	return sources.get(name);
}

const results = new Map<string, Finding[]>();
const notes: string[] = [];
for (const { name } of chosen) {
	const own = sourcesOf(name);
	if (!own) {
		notes.push(`${name}: its folder was not found, so it was not checked.`);
		continue;
	}
	const known = new Set([...roamTokens, ...own.flatMap(({ text }) => [...declared(text)])]);
	const found = own.flatMap((source) => scan(source, known, mapped));
	// Colours and sizes are the theme's own business; a token Roam lacks is a slip there too.
	results.set(name, name === THEME ? found.filter(({ kind }) => kind === "token") : found);
}

// The rules for a plugin are checked with it, so they count as its findings.
const builtIns = join(base, "pi-roam/plugins");
const roamText = [
	roamStyles,
	...readdirSync(builtIns).flatMap((name) => read(join(builtIns, name)).map(({ text }) => text)),
].join("\n");
const rules = readFileSync(join(ROOT, RULES), "utf8");
for (const block of blocks(rules)) {
	if (!plugins.some(({ name }) => name === block.plugin)) {
		notes.push(`${RULES}:${block.line}: ${block.plugin} is not installed.`);
		continue;
	}
	const own = results.has(block.plugin) ? sourcesOf(block.plugin) : undefined;
	if (own) results.get(block.plugin)?.push(...staleRules(block, RULES, own, roamText));
}

const everything = [...folders.keys()].flatMap((name) => (name === THEME ? [] : (sourcesOf(name) ?? [])));
const readAnywhere = new Set(everything.flatMap(({ text }) => text.match(/--[a-zA-Z][\w-]*/g) ?? []));
const offered = [
	...[...mapped].map((name) => ["theme.module.css", name]),
	...[...rules.matchAll(/^\t(--[\w-]+):/gm)].map((match) => [RULES, match[1]]),
] as [string, string][];
for (const [file, name] of offered) {
	if (!readAnywhere.has(name)) notes.push(`${file} sets ${name}, which no installed plugin reads.`);
}

const accepted: Record<string, Accepted> = existsSync(STATE) ? JSON.parse(readFileSync(STATE, "utf8")) : {};
let fresh = 0;
for (const [name, findings] of results) {
	const added = beyond(findings, accepted[name] ?? {});
	fresh += added.length;
	const shown = options.all ? findings : added;
	console.log(`${name}: ${findings.length} found, ${added.length} new`);
	for (const { kind, file, line, text } of shown) console.log(`  ${kind.padEnd(9)} ${file}:${line}  ${text}`);
}
for (const note of notes) console.log(`note: ${note}`);

if (options.accept) {
	for (const [name, findings] of results) accepted[name] = accept(findings);
	mkdirSync(dirname(STATE), { recursive: true });
	writeFileSync(STATE, `${JSON.stringify(accepted, null, "\t")}\n`);
	console.log(`\nAccepted, in ${STATE}`);
} else {
	console.log(`\n${results.size} plugins checked, ${fresh} new.${fresh ? " Accept them with --accept." : ""}`);
	process.exitCode = fresh ? 1 : 0;
}

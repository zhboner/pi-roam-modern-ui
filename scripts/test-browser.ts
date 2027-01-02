// The Roam test server cannot load a plugin whose directory also contains Roam itself. Give the plugin a
// temporary directory and let Node resolve its dependencies through a link back to the installation.
import { spawnSync } from "node:child_process";
import { cpSync, mkdtempSync, readdirSync, realpathSync, rmSync, symlinkSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const folder = mkdtempSync(join(tmpdir(), "modern-ui-browser-"));
try {
	for (const name of readdirSync(".")) {
		if (name === "test" || name === "fonts" || /\.(tsx?|css|json)$/.test(name)) {
			cpSync(name, join(folder, name), { recursive: true });
		}
	}
	symlinkSync(realpathSync("node_modules"), join(folder, "node_modules"), "junction");
	const result = spawnSync(
		process.execPath,
		["--import", "@earendil-works/pi-roam/v1/testing/register", "--test", "--test-force-exit", "test/*.test.tsx"],
		{ cwd: folder, stdio: "inherit" },
	);
	if (result.error) throw result.error;
	process.exitCode = result.status ?? 1;
} finally {
	rmSync(folder, { recursive: true, force: true });
}

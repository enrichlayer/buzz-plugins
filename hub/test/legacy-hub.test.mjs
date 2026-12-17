// EL Hubs from before semantic versions (v50 at c4d93f7, v51 at 4497871, the last live one) reading what new
// plugins and new EL Hubs announce. VERSIONING.md: new code keeps each plugin's frozen integer under `v` and `version`.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { CATALOG, LEGACY_VERSIONS, VERSION_KEY_PREFIX } from "../plugin.js";
import { versionBlock } from "../../scripts/sync-buzz-components.mjs";

const sourceAt = (commit) => {
  try { return execFileSync("git", ["show", `${commit}:hub/plugin.js`], { cwd: new URL("../..", import.meta.url), encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }); } catch { return ""; }
};

for (const [commit, hubVersion] of [["c4d93f7", 50], ["4497871", 51]]) {
  const source = sourceAt(commit);
  test(`EL Hub v${hubVersion}: new announcements are up to date`, { skip: !source && `${commit} is not in this clone` }, async () => {
    const dir = mkdtempSync(join(tmpdir(), `hub-v${hubVersion}-`));
    try {
      writeFileSync(join(dir, "plugin.mjs"), source);
      const old = await import(join(dir, "plugin.mjs"));
      assert.equal(old.VERSION, hubVersion);
      const ids = CATALOG.filter((c) => c.required).map((c) => c.id);
      // What each new plugin's announceVersion() writes, run for real.
      const store = new Map();
      globalThis.localStorage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)) };
      for (const id of ids) new Function(`${versionBlock(id, "1.0.0", LEGACY_VERSIONS[id]).replace("export const VERSION", "const VERSION")}\nannounceVersion();`)();
      delete globalThis.localStorage;
      const storage = { getItem: (k) => store.get(k) ?? null };
      for (const id of ids.filter((x) => x !== "enrichlayer.hub")) {
        assert.ok(store.has(`${VERSION_KEY_PREFIX}${id}`));
        assert.equal(old.readAnnouncedVersion(id, storage), LEGACY_VERSIONS[id]);
        const state = old.pluginUpdateState({ id, status: "installed", source: "git", origin: "main", snapshot: null, now: 1,
          version: old.readAnnouncedVersion(id, storage), latestVersion: old.latestVersionOf(id) });
        assert.equal(state.update, "current", `${id}: not Update available, not Old version`);
      }
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
}

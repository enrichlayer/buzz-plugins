// EL Hubs from before semantic versions (v50 at c4d93f7, v51 at 4497871, the last live one) reading what new
// plugins and new EL Hubs write. VERSIONING.md: new code keeps each plugin's frozen integer under `v` and `version`.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { CATALOG, LEGACY_VERSIONS, STATUS_D, STATUS_KIND, VERSION_KEY_PREFIX, buildStatusPayload } from "../plugin.js";
import { versionBlock } from "../../scripts/sync-buzz-components.mjs";

const sourceAt = (commit) => {
  try { return execFileSync("git", ["show", `${commit}:hub/plugin.js`], { cwd: new URL("../..", import.meta.url), encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }); } catch { return ""; }
};

for (const [commit, hubVersion] of [["c4d93f7", 50], ["4497871", 51]]) {
  const source = sourceAt(commit);
  test(`EL Hub v${hubVersion}: new announcements are up to date, new teammates' reports show no false alarm`, { skip: !source && `${commit} is not in this clone` }, async () => {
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

      // A teammate on a new EL Hub with every plugin at 1.0.0.
      const payload = buildStatusPayload(Object.fromEntries(ids.map((id) => [id, "installed"])), ids, Date.now(), Object.fromEntries(ids.map((id) => [id, { update: "current", version: "1.0.0" }])));
      const report = old.parseStatusEvent({ kind: STATUS_KIND, pubkey: "a".repeat(64), created_at: 1_800_000_000, tags: [["d", STATUS_D]], id: "b".repeat(64), content: JSON.stringify(payload) });
      assert.ok(report, "the old EL Hub accepts the new report");
      const st = old.personStatus(report, old.CATALOG.filter((c) => c.required));
      assert.deepEqual(st.issues.outOfDate, [], "the new teammate is up to date in the old Team status");
      // The new EL Hub reports EL Hub's frozen 51: v50 learns a newer EL Hub exists (true); v51 sees no change.
      assert.equal(old.latestVersionOf("enrichlayer.hub"), 51);
      assert.equal(old.pluginUpdateState({ id: "enrichlayer.hub", status: "installed", source: "git", origin: "main", snapshot: null, now: 1, version: hubVersion, latestVersion: old.latestVersionOf("enrichlayer.hub") }).update,
        hubVersion < 51 ? "available" : "current");
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
}

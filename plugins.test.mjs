import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const grants = {
  hub: undefined,
  setup: undefined,
  provision: undefined,
  deck: {
    commands: [
      {"id": "daemon-status", "program": "el-deckd", "args": ["status", "--json"], "maxOutputBytes": 65536},
      {"id": "fleet", "program": "el-deck", "args": ["--no-tui", "--no-autostart", "--topic", "fleet", "--format", "json"], "maxOutputBytes": 1048576},
      {"id": "dispatch", "program": "el-deck", "args": ["--no-tui", "--no-autostart", "--topic", "dispatch", "--format", "json"], "maxOutputBytes": 1048576},
      {"id": "mrs", "program": "el-deck", "args": ["--no-tui", "--no-autostart", "--topic", "mrs", "--format", "json"], "maxOutputBytes": 1048576},
      {"id": "setup-health", "program": "el-deck", "args": ["--no-tui", "--no-autostart", "--topic", "setupHealth", "--format", "json"], "maxOutputBytes": 1048576},
      {"id": "hygiene", "program": "el-deck", "args": ["--no-tui", "--no-autostart", "--topic", "hygiene", "--format", "json"], "maxOutputBytes": 1048576},
      {"id": "factory-durability", "program": "el-deck", "args": ["--no-tui", "--no-autostart", "--topic", "factoryDurability", "--format", "json"], "maxOutputBytes": 1048576},
      {"id": "agent-graph", "program": "el-deck", "args": ["--no-tui", "--no-autostart", "--topic", "agentGraph", "--format", "json"], "maxOutputBytes": 1048576},
      {"id": "convergence-graph", "program": "el-deck", "args": ["--no-tui", "--no-autostart", "--topic", "convergenceGraph", "--format", "json"], "maxOutputBytes": 1048576},
    ],
    processes: [
      {"id": "operator-agent", "program": "buzz-operator-agent"},
      {"id": "deck-agent", "program": "el-deck-mac-agent"},
      {"id": "deck-cli", "program": "el-deck"},
      {"id": "task-dashboard", "program": "enrichlayer-buzz-dashboard"},
      {"id": "workbench-cli", "program": "el-workbench"},
      {"id": "factory-workspace-timeline", "program": "enrichlayer-factory-workspace-timeline"},
      {"id": "tools-mirror-head", "program": "enrichlayer-tools-mirror"},
    ],
  },
  annotations: undefined,
  coding: undefined,
  "el-buzz-theme": undefined,
  linear: {
    networkOrigins: ["https://api.linear.app"],
    processes: [{ id: "linear-credentials", program: "enrichlayer-linear-credentials" }],
  },
  review: { files: true, processes: [{ id: "git", program: "git" }, { id: "jj", program: "jj" }] },
};

for (const [folder, host] of Object.entries(grants)) {
  test(folder, async () => {
    const read = file => readFileSync(new URL(`./${folder}/${file}`, import.meta.url));
    const manifest = JSON.parse(read("manifest.json"));
    assert.equal(manifest.id, `enrichlayer.${folder}`);
    assert.equal(manifest.apiVersion, 1);
    assert.deepEqual(manifest.host, host);
    const source = read("plugin.js").toString("base64");
    const plugin = await import(`data:text/javascript;base64,${source}`);
    assert.equal(typeof plugin.apply, "function");
    const companions = Object.keys(grants).filter(name => name !== folder).sort();
    if (folder === "hub") {
      assert.deepEqual(plugin.CATALOG.map(row => row.source.path).sort(), companions);
      for (const { id, source } of plugin.CATALOG) {
        assert.equal(id, `enrichlayer.${source.path}`);
        assert.equal(source.repository, "https://github.com/enrichlayer/buzz-plugins.git");
        assert.equal(source.reference, "main");
      }
    }
    if (folder === "setup") {
      assert.deepEqual(plugin.TEAM_PLUGINS.map(row => row.path).sort(), companions);
    }
    if (folder === "review") {
      assert.deepEqual(plugin.SERVICE_KEYS, []);
      assert.deepEqual(plugin.SERVICE_ROOT_KEYS, []);
      const viewer = "a".repeat(64);
      let filters;
      await plugin.discoverReviewPage({ viewer, read: async input => {
        filters = input;
        return [];
      } }, "channel");
      assert.deepEqual(filters, [
        { kinds: [1618], "#p": [viewer], limit: 50 },
        { kinds: [1618], authors: [viewer], limit: 50 },
      ]);
    }
  });
}

test("Hub and Readiness embed the same Buzz component adapter", () => {
  const adapter = folder => readFileSync(new URL(`./${folder}/plugin.js`, import.meta.url), "utf8")
    .match(/^const BUZZ_COMPONENT_CSS = (.+);$/m)?.[1];
  assert.ok(adapter("hub"));
  assert.equal(adapter("hub"), adapter("setup"));
});

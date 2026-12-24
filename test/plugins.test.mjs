import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const grants = {
  // Silent updates (macOS): the declared updater script is hub/updater.sh, byte for byte.
  hub: {
    commands: [
      { id: "machine", program: "uname", args: ["-m"] },
    ],
    processes: [{ id: "apply-updates", program: "sh", args: ["-c", readFileSync(new URL("../hub/updater.sh", import.meta.url), "utf8").replace(/\n$/, ""), "el-hub-updater"] }],
    networkOrigins: ["https://github.com", "https://release-assets.githubusercontent.com", "https://objects.githubusercontent.com"],
  },
  alerts: undefined,
  enrich: { networkOrigins: ["https://api.enrichlayer.com", "https://enrichlayer.com"] },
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
      {"id": "agent-work", "program": "enrichlayer-agent-work"},
    ],
  },
  unfurl: { networkOrigins: ["https://publish.x.com", "https://cdn.syndication.twimg.com", "https://pbs.twimg.com", "https://buzz-private-preview.verticalint-cloudflare.workers.dev"], publicPages: true, publicImages: true,
    processes: [{ id: "unfurl-broker", program: "enrichlayer-unfurl-broker" }] },
  standups: {"commands": [{"id": "standup-roster", "program": "enrichlayer-standups", "args": [], "maxOutputBytes": 65536}]},
  delivery: {"commands": [{"id": "delivery", "program": "enrichlayer-delivery", "args": [], "maxInputBytes": 8192, "maxOutputBytes": 1048576}]},
  annotations: undefined,
  coding: undefined,
  linear: {
    networkOrigins: ["https://api.linear.app"],
    processes: [{ id: "linear-credentials", program: "enrichlayer-linear-credentials" }],
  },
  review: { files: true, networkOrigins: ["https://gitlab.com", "https://api.github.com"], processes: [{ id: "git", program: "git" }, { id: "jj", program: "jj" }, { id: "review-provider", program: "enrichlayer-review-provider" },
    { id: "glab", program: "glab", args: ["api", "--hostname", "gitlab.com", "--method", "GET"] },
    { id: "github-repository", program: "gh", args: ["repo", "view", "--json", "description,stargazerCount,primaryLanguage,defaultBranchRef", "--"] }] },
};

for (const [folder, host] of Object.entries(grants)) {
  test(folder, async () => {
    const read = file => readFileSync(new URL(`../${folder}/${file}`, import.meta.url));
    const manifest = JSON.parse(read("manifest.json"));
    assert.equal(manifest.id, `enrichlayer.${folder}`);
    assert.equal(manifest.apiVersion, 1);
    assert.deepEqual(manifest.host, host);
    const source = read("plugin.js").toString("base64");
    const plugin = await import(`data:text/javascript;base64,${source}`);
    assert.equal(typeof plugin.apply, "function");
    if (folder === "hub") {
      // Every plugin in this repository, EL Hub itself first.
      assert.equal(plugin.CATALOG[0].id, "enrichlayer.hub");
      assert.deepEqual(plugin.CATALOG.map(row => row.source.path).sort(), Object.keys(grants).sort());
      for (const { id, source } of plugin.CATALOG) {
        assert.equal(id, `enrichlayer.${source.path}`);
        assert.equal(source.repository, "https://github.com/enrichlayer/buzz-plugins.git");
        assert.equal(source.reference, "main");
      }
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

// One name per plugin: the manifest, Hub's catalog and the README all use the same short name.
const NAMES = {
  deck: "Operator",
  delivery: "Delivery",
  review: "Reviews",
  coding: "Coding controls",
  alerts: "Grafana Alerts",
  enrich: "Enrich Layer",
  standups: "Standups",
  annotations: "Annotations",
  linear: "Linear",
  provision: "Provision",
  unfurl: "el-unfurl",
  hub: "EL Hub",
};

test("each plugin has one name in its manifest, Hub's catalog and the README", async () => {
  const read = file => readFileSync(new URL(`../${file}`, import.meta.url), "utf8");
  const hub = await import(`data:text/javascript;base64,${Buffer.from(read("hub/plugin.js")).toString("base64")}`);
  const readme = read("README.md");
  assert.deepEqual(Object.keys(NAMES).sort(), Object.keys(grants).sort());
  for (const [folder, name] of Object.entries(NAMES)) {
    assert.equal(JSON.parse(read(`${folder}/manifest.json`)).name, name, folder);
    assert.equal(hub.CATALOG.find(row => row.source.path === folder).name, name, folder);
    assert.ok(readme.includes(`| **${name}** | [\`${folder}\`](${folder}) |`), `README row for ${folder}`);
  }
});

test("the retired Setup plugin is gone", () => {
  assert.throws(() => readFileSync(new URL("../setup/manifest.json", import.meta.url)));
});

test("Buzz's own update checker is off for every team plugin: EL Hub updates them and announces it", async () => {
  const { CATALOG } = await import("../hub/plugin.js");
  for (const row of CATALOG) {
    const manifest = JSON.parse(readFileSync(new URL(`../${row.source.path}/manifest.json`, import.meta.url), "utf8"));
    assert.deepEqual(manifest.updates, { defaultEnabled: false }, row.id);
  }
});

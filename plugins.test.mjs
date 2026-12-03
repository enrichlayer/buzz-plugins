import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const grants = {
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

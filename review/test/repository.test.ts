import test from "node:test";
import assert from "node:assert/strict";
import { JSDOM } from "jsdom";
import React, { act, type ComponentType } from "react";
import { createRoot } from "react-dom/client";
import { host, present } from "./fakes.ts";
import { apply } from "./plugin.ts";

const url = "https://github.com/example/alto";
type Panel = { id: string; matches(target: string): boolean; component: ComponentType<{ target: string }> };

test("the repository panel honors the GitHub link preference and reads only the selected repository", async () => {
  const dom = new JSDOM("<main></main>");
  Object.assign(globalThis, {window: dom.window, document: dom.window.document, IS_REACT_ACT_ENVIRONMENT: true});
  const root = createRoot(present(document.querySelector("main")));
  const panels: Panel[] = [];
  let enabled = false, signedIn = false, publicAvailable = false;
  const requests: string[] = [];
  apply(host({ react: React, pages: { register() {} },
    panels: { register: (panel: Panel) => panels.push(panel), snapshot: () => [{pluginId: "buzz.github", id: "object", matches: () => enabled}] },
    host: {
      spawn: async (id: string, options: {args: string[]; onStdout(chunk: string): void}) => {
        assert.equal(id, "github-repository");
        assert.ok(options.args[0] === url || options.args[0] === url + "2");
        if (signedIn) options.onStdout(JSON.stringify({description:"Signed-in repo", stargazerCount:0, defaultBranchRef:null}));
        return {end: async () => {}, exited: Promise.resolve(signedIn ? 0 : 1)};
      },
      request: async (request: {method: string; url: string}) => {
        assert.equal(request.method, "GET");
        requests.push(request.url);
        return publicAvailable ? {status:200,body: JSON.stringify({description:"Public repo",stargazers_count:2,default_branch:"main"})} : {status:404};
      },
    },
  }));
  try {
    const panel = present(panels.find(p => p.id === "github-repository"));
    assert.equal(panel.matches(url), false);
    enabled = true;
    assert.equal(panel.matches(url), true);
    for (const other of [url + "/pull/1", url + "?q=1", url + "#file", url.replace("github.com", "github.com.example"), "https://github.com/settings/profile"])
      assert.equal(panel.matches(other), false, other);
    await act(() => root.render(React.createElement(panel.component, {target:url})));
    assert.match(present(document.querySelector('[role="alert"]')).textContent ?? "", /private repository/);
    publicAvailable = true;
    await act(() => present(document.querySelector("button")).click());
    assert.match(document.body.textContent ?? "", /Public repoStars2Default branchmain/);
    signedIn = true;
    await act(() => root.render(React.createElement(panel.component, {target:url+"2"})));
    assert.match(document.body.textContent ?? "", /Signed-in repoStars0Read with your GitHub CLI/);
    assert.deepEqual(requests, Array(2).fill("https://api.github.com/repos/example/alto"));
  } finally {
    await act(() => root.unmount());
    dom.window.close();
  }
});

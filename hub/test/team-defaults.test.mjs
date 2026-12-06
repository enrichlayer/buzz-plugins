// Team defaults: EL Hub stores the team's settings for other plugins and announces them on every start.
import assert from "node:assert/strict";
import { test } from "node:test";

import { TEAM_DEFAULTS, TEAM_DEFAULTS_EVENT, TEAM_DEFAULTS_KEY, publishTeamDefaults } from "../plugin.js";
import { mapStorage, mount } from "./test-helpers.mjs";

const EXPECTED = { enrich: { share: true, askAgent: false, skipSites: ["verticalint.co"] }, unfurl: { quietChannels: ["team-daily"] }, linear: { quietChannels: ["team-daily"] } };

function eventTarget() {
  const target = new EventTarget();
  const seen = [];
  target.addEventListener(TEAM_DEFAULTS_EVENT, (e) => seen.push(e.detail));
  return { target, seen };
}

test("the key, event and Enrich Layer values are the ones Enrich Layer reads", () => {
  assert.equal(TEAM_DEFAULTS_KEY, "enrichlayer.team-defaults.v1");
  assert.equal(TEAM_DEFAULTS_EVENT, "enrichlayer.team-defaults");
  assert.deepEqual(TEAM_DEFAULTS, EXPECTED);
});

test("an empty store gets the defaults and the event carries them", () => {
  const s = mapStorage(new Map());
  const { target, seen } = eventTarget();
  assert.equal(publishTeamDefaults(s, target), true);
  assert.deepEqual(JSON.parse(s.getItem(TEAM_DEFAULTS_KEY)), EXPECTED);
  assert.deepEqual(seen, [EXPECTED]);
});

test("the same value is not rewritten, but the event is dispatched on every start", () => {
  const s = mapStorage(new Map([[TEAM_DEFAULTS_KEY, JSON.stringify(EXPECTED)]]));
  let writes = 0;
  const counting = { ...s, setItem: (k, v) => { writes++; s.setItem(k, v); } };
  const { target, seen } = eventTarget();
  assert.equal(publishTeamDefaults(counting, target), false);
  assert.equal(publishTeamDefaults(counting, target), false);
  assert.equal(writes, 0);
  assert.equal(seen.length, 2);
});

test("a different or broken stored value is replaced", () => {
  for (const old of [JSON.stringify({ enrich: { share: false, askAgent: true } }), "{not json"]) {
    const s = mapStorage(new Map([[TEAM_DEFAULTS_KEY, old]]));
    assert.equal(publishTeamDefaults(s, eventTarget().target), true);
    assert.deepEqual(JSON.parse(s.getItem(TEAM_DEFAULTS_KEY)), EXPECTED);
  }
});

test("a listener cannot change what later listeners or starts see", () => {
  const s = mapStorage(new Map());
  const target = new EventTarget();
  target.addEventListener(TEAM_DEFAULTS_EVENT, (e) => { e.detail.enrich.share = false; });
  publishTeamDefaults(s, target);
  assert.deepEqual(TEAM_DEFAULTS, EXPECTED);
  assert.deepEqual(JSON.parse(s.getItem(TEAM_DEFAULTS_KEY)), EXPECTED);
});

test("missing or throwing storage and targets never throw; the event still goes out", () => {
  const { target, seen } = eventTarget();
  const throwing = { getItem: () => { throw new Error("denied"); }, setItem: () => { throw new Error("denied"); } };
  assert.equal(publishTeamDefaults(throwing, target), false);
  assert.equal(publishTeamDefaults(undefined, target), false);
  assert.deepEqual(seen, [EXPECTED, EXPECTED]);
  assert.doesNotThrow(() => publishTeamDefaults(mapStorage(new Map()), { dispatchEvent: () => { throw new Error("no"); } }));
  assert.doesNotThrow(() => publishTeamDefaults(mapStorage(new Map()), undefined));
});

test("starting EL Hub stores the defaults and announces them on the window", () => {
  // Node's global object is not an EventTarget; stand in for the browser window.
  const saved = { storage: globalThis.localStorage, dispatchEvent: globalThis.dispatchEvent };
  const { target, seen } = eventTarget();
  globalThis.localStorage = mapStorage();
  globalThis.dispatchEvent = (e) => target.dispatchEvent(e);
  try {
    const { stop } = mount();
    assert.deepEqual(JSON.parse(globalThis.localStorage.getItem(TEAM_DEFAULTS_KEY)), EXPECTED);
    assert.deepEqual(seen, [EXPECTED]);
    stop();
  } finally {
    for (const [name, key] of [["storage", "localStorage"], ["dispatchEvent", "dispatchEvent"]]) {
      if (saved[name] === undefined) delete globalThis[key];
      else globalThis[key] = saved[name];
    }
  }
});

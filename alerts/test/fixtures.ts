// Exercise the built plugin with fictitious publishers, channels and Sentry workspace.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import type { Plugin } from "./plugin.ts";

export const viewer = "1".repeat(64), publisher = "2".repeat(64), id = "3".repeat(64);
export const origin = "https://example.invalid", channel = "fixture-channel";
export const grafana = { channelId: "monitoring", authorId: "5".repeat(64) };
export const sentry = { channelId: "issues", authorId: "6".repeat(64) };
export const middleware = { ...sentry, channelId: "endpoints" };
export const sentryHost = "sample.sentry.io";
export const issueURL = "https://" + sentryHost + "/issues/12345/";
export const issue = ["Sentry issue", "```", "Request timed out", "Profile lookup in /fixture", "```", issueURL].join("\n");

let source = readFileSync(new URL("../plugin.js", import.meta.url), "utf8");
for (const [name, identity, host] of [
  ["alerts", { channelId: channel, authorId: publisher }, undefined],
  ["alerts-grafana", grafana, undefined],
  ["alerts-sentry", sentry, sentryHost],
  ["alerts-endpoint-middleware", middleware, sentryHost],
] as const) {
  const fields = [origin, identity.channelId, identity.authorId];
  if (host) fields.push(host);
  const pin = createHash("sha256").update(JSON.stringify(fields)).digest("hex");
  const pattern = new RegExp('(name: "' + name + '",\\s*provider: "' + (host ? "sentry" : "grafana") + '",\\s*pin: ")[a-f0-9]{64}"');
  assert.match(source, pattern, "missing route for " + name);
  source = source.replace(pattern, (_, prefix: string) => prefix + pin + '"');
}
export const { apply }: Plugin = await import("data:text/javascript;base64," + Buffer.from(source).toString("base64"));

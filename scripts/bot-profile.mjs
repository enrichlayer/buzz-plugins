// Provision or update a standalone bot's public profile after community admission.
import { execFileSync } from "node:child_process";
import { setTimeout as delay } from "node:timers/promises";
import { parseArgs } from "node:util";
import { pathToFileURL } from "node:url";
import { decode } from "nostr-tools/nip19";
import { getPublicKey, verifyEvent } from "nostr-tools/pure";
import { hexToBytes } from "nostr-tools/utils";

/** As the buzz CLI: ws -> http, wss -> https, no trailing slash; a bare host means https://. */
export function normalizeRelayUrl(value) {
  if (typeof value !== "string" || !value.trim()) throw new Error("BUZZ_RELAY_URL is not set.");
  let v = value.trim().replace(/^wss:\/\//i, "https://").replace(/^ws:\/\//i, "http://");
  if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(v)) v = `https://${v}`;
  let url;
  try { url = new URL(v); } catch { throw new Error("BUZZ_RELAY_URL is not a valid URL."); }
  if (url.protocol !== "https:" && url.protocol !== "http:") throw new Error("BUZZ_RELAY_URL must be http(s) or ws(s).");
  return url.href.replace(/\/+$/, "");
}

/** 32-byte secret key from 64 hex characters or an nsec. Never echoes the value. */
export function parseSecretKey(value) {
  if (typeof value !== "string" || !value.trim()) throw new Error("BUZZ_PRIVATE_KEY is not set.");
  const v = value.trim();
  if (/^[0-9a-fA-F]{64}$/.test(v)) return hexToBytes(v.toLowerCase());
  if (v.startsWith("nsec1")) {
    try {
      const d = decode(v);
      if (d.type === "nsec") return d.data;
    } catch {}
  }
  throw new Error("BUZZ_PRIVATE_KEY must be 64 hex characters or an nsec.");
}

function buzz(args, env, input) {
  return execFileSync("buzz", ["raw", ...args], {
    env: { ...env, BUZZ_OUTPUT_FORMAT: "json" }, input, encoding: "utf8", timeout: 30000, stdio: ["pipe", "pipe", "pipe"],
  });
}

export async function setBotProfile(args, env, run = buzz) {
  const { values } = parseArgs({ args, options: {
    name: { type: "string" }, about: { type: "string" },
    avatar: { type: "string" }, nip05: { type: "string" },
  } });
  const pubkey = env.BUZZ_AGENT_PUBKEY;
  if (!pubkey || getPublicKey(parseSecretKey(env.BUZZ_PRIVATE_KEY)) !== pubkey || env.BUZZ_AUTH_TAG) {
    throw new Error("Supply the standalone bot's matching BUZZ_AGENT_PUBKEY and BUZZ_PRIVATE_KEY.");
  }
  const relay = normalizeRelayUrl(env.BUZZ_RELAY_URL);
  const read = () => {
    const filter = { kinds: [0], authors: [pubkey], limit: 1 };
    const events = JSON.parse(run(["query", "--relay", relay, JSON.stringify(filter)], env));
    if (!Array.isArray(events) || events.length > 1) throw new Error("Unexpected profile query result.");
    if (!events.length) return null;
    const [event] = events;
    if (event?.kind !== 0 || event.pubkey !== pubkey || !verifyEvent(event)) {
      throw new Error("Invalid signed bot profile.");
    }
    if (event.tags.some(([key]) => key === "auth")) throw new Error("Use native provisioning for delegated agents.");
    return event;
  };
  const previous = read();
  const profile = previous ? JSON.parse(previous.content) : {};
  if (!profile || typeof profile !== "object" || Array.isArray(profile)) throw new Error("Invalid profile content.");
  if (values.name !== undefined) profile.display_name = values.name.trim();
  if (!(profile.display_name ?? profile.name)?.trim()) throw new Error("Supply --name for a new bot.");
  if (values.about !== undefined) profile.about = values.about;
  if (values.avatar !== undefined) profile.picture = values.avatar;
  if (values.nip05 !== undefined) profile.nip05 = values.nip05;
  profile.bot = true;
  const content = JSON.stringify(profile);
  if (previous?.content === content) return previous.id;

  // Replaceable events in the same second can lose the relay's tie-break.
  if (previous) {
    const wait = (previous.created_at + 1) * 1000 - Date.now();
    if (wait > 2000) throw new Error("Existing profile is ahead of the local clock.");
    if (wait > 0) await delay(wait);
  }
  if (read()?.id !== previous?.id) throw new Error("Profile changed concurrently. Retry.");
  const tags = previous?.tags ?? [];
  run(["publish", "--relay", relay, "--event-json", "-"], env, JSON.stringify({ kind: 0, tags, content }));
  const saved = read();
  if (saved?.content !== content || JSON.stringify(saved.tags) !== JSON.stringify(tags)) {
    throw new Error("Relay did not confirm the requested bot profile.");
  }
  return saved.id;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    console.log(await setBotProfile(process.argv.slice(2), process.env));
  } catch (error) {
    console.error(error.status != null ? "Buzz profile operation failed." : error.message);
    process.exitCode = 1;
  }
}

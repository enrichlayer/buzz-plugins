import { pathToFileURL } from "node:url";
import { readConfirmedReviews, readReviewById, reviewModel, reviewFindings } from "../review/plugin.js";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { matchFilter, verifyEvent } from "nostr-tools";

const runProcess = promisify(execFile);
function requireValue(ok, message) { if (!ok) throw new Error(message); }
export function relayClient(relay) {
  const url = new URL(relay);
  requireValue(!url.username && !url.password && !url.search && !url.hash && url.pathname === "/" &&
    (url.protocol === "https:" || (url.protocol === "http:" && ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname))), "Specify a secure Buzz relay origin or loopback fixture.");
  async function buzz(args) {
    const { stdout } = await runProcess("buzz", ["--relay", url.origin, ...args], { timeout: 60000, maxBuffer: 16 * 1024 * 1024 });
    return JSON.parse(stdout);
  }
  async function readRemote(filters) {
    const batches = await Promise.all(filters.map(async filter => {
      const records = await buzz(["raw", "query", JSON.stringify(filter)]);
      requireValue(Array.isArray(records), "Relay did not return a list of signed events.");
      return records.filter(event => verifyEvent(event) && matchFilter(filter, event));
    }));
    return [...new Map(batches.flat().map(event => [event.id, event])).values()];
  }
  return { buzz, readRemote };
}


export async function handoff(session, channel, id, expectedHead) {
  const root = await readReviewById(session, channel, id);
  const changes = [1619, 1630, 1631, 1632, 1633];
  const filters = [
    { kinds: [1], "#e": [id] },
    { kinds: [9], "#h": [channel], "#e": [id] },
    { kinds: changes, "#E": [id] }, { kinds: changes, "#e": [id] },
  ];
  const related = await readConfirmedReviews(session, filters.map(filter => ({ ...filter, limit: 500 })));
  if (related.length >= 500) throw new Error("Review may be truncated.");
  const model = reviewModel(root, related);
  if (!expectedHead || expectedHead !== model.commit) throw new Error("Review revision changed.");
  return { source: id, repository: model.repoAddress, channel, head: model.commit,
    branch: model.branchName, findings: reviewFindings(model.threads, model.commit) };
}
if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const [relay, channel, id, head] = process.argv.slice(2);
  try {
    const session = relayClient(relay);
    const [me] = await session.buzz(["users","get"]);
    const members = await session.buzz(["channels","members","--channel",channel]);
    if (!me?.pubkey || !members.some(m => m.pubkey === me.pubkey)) throw new Error("Membership required.");
    console.log(JSON.stringify(await handoff(session, channel, id, head)));
  } catch {
    console.error("Cannot verify review membership, history or current head.");
    process.exitCode = 1;
  }
}

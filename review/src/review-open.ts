// Requests for a review root: stock Buzz cannot sign the NIP-34 root, so the page queues a signed kind-9 request that
// the canonical CLI or a review worker turns into the root.
import { COMMIT, HEX64, REVIEW_PROTOCOL, isHex64 } from "./constants";
import { SERVICE_KEYS } from "./service-keys";
import type { EventInput, SignedEvent } from "./types";

export const REVIEW_OPEN_LABEL = "review-open";

const MAX_OPEN_BODY = 20_000;
const MAX_OPEN_SUBJECT = 500;
const MAX_CLONES = 5;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

function repoAddressParts(value: string | null | undefined) {
  const parts = String(value ?? "").trim().split(":");
  if (parts.length < 2 || parts.length > 3 || parts[0] !== "30617") return null;
  const owner = parts[1].toLowerCase();
  if (!HEX64.test(owner)) return null;
  const repoId = parts[2] ?? "";
  if (parts.length === 3 && !repoId.trim()) return null;
  return { owner, repoId: repoId.trim() };
}

/** The review request form's fields, as typed: each is trimmed and checked by reviewOpenInput. */
export type ReviewOpenOptions = Readonly<{
  viewer?: string | null;
  channelId?: string;
  repoAddress?: string;
  subject?: string;
  body?: string;
  commit?: string;
  mergeBase?: string;
  branchName?: string;
  cloneUrls?: readonly string[];
  reviewers?: readonly string[];
}>;

export function reviewOpenInput(options: ReviewOpenOptions | null | undefined): EventInput {
  const viewer = String(options?.viewer ?? "").toLowerCase();
  if (!HEX64.test(viewer)) throw new Error("Connect a Buzz identity before requesting a review root.");
  const channelId = String(options?.channelId ?? "");
  if (!/^[A-Za-z0-9_-]{1,128}$/.test(channelId)) throw new Error("Choose the channel that owns this review.");
  const repo = repoAddressParts(options?.repoAddress);
  if (!repo) throw new Error("Enter a repository address like 30617:<owner key>[:<repo id>].");
  const subject = String(options?.subject ?? "").trim();
  if (!subject || subject.length > MAX_OPEN_SUBJECT) throw new Error(`Enter a subject of 1–${MAX_OPEN_SUBJECT} characters.`);
  const body = String(options?.body ?? "");
  if (body.length > MAX_OPEN_BODY) throw new Error(`The description must stay under ${MAX_OPEN_BODY} characters.`);
  const commit = String(options?.commit ?? "").trim().toLowerCase();
  if (!COMMIT.test(commit)) throw new Error("Enter the full head commit to review.");
  const mergeBase = String(options?.mergeBase ?? "").trim().toLowerCase();
  if (mergeBase && !COMMIT.test(mergeBase)) throw new Error("Enter the merge base as a full commit.");
  const branchName = String(options?.branchName ?? "").trim().slice(0, 200);
  const clones = [...new Set((options?.cloneUrls ?? []).map((url) => String(url).trim()).filter(Boolean))];
  if (!clones.length || clones.length > MAX_CLONES) throw new Error(`Enter 1–${MAX_CLONES} clone URLs.`);
  for (const url of clones) {
    if (!/^(https|file):\/\/\S+$/.test(url) || url.length > 2_048) throw new Error(`Clone URL is not a supported address: ${url}`);
  }
  const reviewers = [...new Set((options?.reviewers ?? []).map((key) => String(key).trim().toLowerCase()).filter(Boolean))];
  if (reviewers.length > 16 || reviewers.some((key) => !HEX64.test(key))) throw new Error("Enter up to 16 exact reviewer public keys.");
  if (reviewers.includes(viewer)) throw new Error("The review author cannot review their own change.");
  const requestId = globalThis.crypto?.randomUUID?.() ?? `${commit.slice(0, 24)}-request`;
  return {
    kind: 9,
    content: body.trim(),
    tags: [
      ["h", channelId],
      ["t", REVIEW_PROTOCOL],
      ["t", REVIEW_OPEN_LABEL],
      ["request-id", requestId],
      ["subject", subject],
      ["a", `30617:${repo.owner}${repo.repoId ? `:${repo.repoId}` : ""}`],
      ["c", commit],
      ...(mergeBase ? [["merge-base", mergeBase]] : []),
      ...(branchName ? [["branch-name", branchName]] : []),
      ...clones.map((url) => ["clone", url]),
      ["p", repo.owner],
      ["p", viewer],
      ...reviewers.map((key) => ["p", key]),
    ],
  };
}

/** A signed request for a review root (parseReviewOpen). */
export type ReviewOpenRequest = Readonly<{
  id: string;
  pubkey: string;
  channelId: string;
  requestId: string;
  repoAddress: string;
  owner: string;
  repoId: string;
  commit: string;
  mergeBase: string | null;
  branchName: string;
  cloneUrls: string[];
  subject: string;
  body: string;
  reviewers: string[];
}>;

export function parseReviewOpen(event: SignedEvent | null | undefined, channelId: string): ReviewOpenRequest | null {
  if (!event || event.kind !== 9 || !HEX64.test(String(event.id ?? ""))) return null;
  const tags = Array.isArray(event.tags) ? event.tags : [];
  const roles = tags.filter((tag) => tag[0] === "t").map((tag) => tag[1]);
  if (!roles.includes(REVIEW_OPEN_LABEL) || !roles.includes(REVIEW_PROTOCOL)) return null;
  const h = tags.filter((tag) => tag[0] === "h").map((tag) => tag[1]);
  if (h.length !== 1 || h[0] !== channelId) return null;
  const repo = repoAddressParts(tags.find((tag) => tag[0] === "a")?.[1]);
  const commit = String(tags.find((tag) => tag[0] === "c")?.[1] ?? "").toLowerCase();
  const subject = String(tags.find((tag) => tag[0] === "subject")?.[1] ?? "").trim();
  const requestId = String(tags.find((tag) => tag[0] === "request-id")?.[1] ?? "");
  if (!repo || !COMMIT.test(commit) || !subject || subject.length > MAX_OPEN_SUBJECT) return null;
  if (typeof event.content !== "string" || event.content.length > MAX_OPEN_BODY) return null;
  const mergeBase = String(tags.find((tag) => tag[0] === "merge-base")?.[1] ?? "").toLowerCase();
  return {
    id: event.id,
    pubkey: String(event.pubkey ?? "").toLowerCase(),
    channelId,
    requestId,
    repoAddress: `30617:${repo.owner}${repo.repoId ? `:${repo.repoId}` : ""}`,
    owner: repo.owner,
    repoId: repo.repoId,
    commit,
    mergeBase: COMMIT.test(mergeBase) ? mergeBase : null,
    branchName: String(tags.find((tag) => tag[0] === "branch-name")?.[1] ?? "").slice(0, 200),
    cloneUrls: tags.filter((tag) => tag[0] === "clone").map((tag) => tag[1]).filter((url) => /^(https|file):\/\//.test(url)).slice(0, MAX_CLONES),
    subject,
    body: event.content,
    reviewers: tags.filter((tag) => tag[0] === "p").map((tag) => String(tag[1]).toLowerCase()).filter((key) => key !== repo.owner && key !== String(event.pubkey).toLowerCase()),
  };
}

// Callers supply signature-verified events. Only a scoped root or an explicit
// result from the requester, repository owner or configured worker completes it.
export function reviewOpenSatisfied(requests: readonly ReviewOpenRequest[] | null | undefined, events: readonly (SignedEvent | null | undefined)[] | null | undefined, servicePubkeys: Iterable<string> = SERVICE_KEYS) {
  return (requests ?? []).filter((request) => !(events ?? []).some((event) => {
    const trusted = new Set([request.pubkey, request.owner, ...servicePubkeys]);
    if (!isHex64(event?.id) || !isHex64(event?.pubkey) || !trusted.has(event.pubkey)) return false;
    const tags = Array.isArray(event.tags) ? event.tags : [];
    const exact = (name: string, value: string) => {
      const matches = tags.filter((tag) => tag[0] === name);
      return matches.length === 1 && matches[0][1] === value;
    };
    if (!exact("h", request.channelId) || !exact("a", request.repoAddress) || !exact("c", request.commit)) return false;
    const references = tags.filter((tag) => tag[0] === "e" && tag[3] === "review-request");
    if (references.length !== 1 || references[0][1] !== request.id) return false;
    if (event.kind === 1618) return true;
    const roots = tags.filter((tag) => tag[0] === "e" && tag[3] === "review-root");
    return event.kind === 9 &&
      tags.some((tag) => tag[0] === "t" && tag[1] === REVIEW_PROTOCOL) &&
      tags.some((tag) => tag[0] === "t" && tag[1] === "review-open-result") &&
      roots.length === 1 && HEX64.test(roots[0][1]) && roots[0][1] !== request.id;
  }));
}

export function reviewOpenCommand(request: ReviewOpenRequest | null | undefined) {
  if (!request || !HEX64.test(request.owner ?? "")) throw new Error("The review request has no repository owner.");
  if (!request.repoId) throw new Error("The repository address has no repo id, so the canonical CLI cannot open it. Use 30617:<owner>:<repo id>.");
  if (!COMMIT.test(request.commit ?? "")) throw new Error("The review request has no usable head commit.");
  if (!Array.isArray(request.cloneUrls) || !request.cloneUrls.length) throw new Error("The review request has no clone URL.");
  return [
    "pr", "open",
    "--repo-owner", request.owner,
    "--repo-id", request.repoId,
    "--subject", request.subject,
    "--body-file", "-",
    "--commit", request.commit,
    ...(request.mergeBase ? ["--merge-base", request.mergeBase] : []),
    ...(request.branchName ? ["--branch-name", request.branchName] : []),
    ...request.cloneUrls.flatMap((url) => ["--clone", url]),
    "--channel", request.channelId,
    ...request.reviewers.flatMap((key) => ["--to", key]),
    "--label", REVIEW_OPEN_LABEL,
  ];
}

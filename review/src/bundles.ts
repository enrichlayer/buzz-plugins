// JJ review bundles: several reviews of one repository, decided by one signed bundle verdict.
import { COMMIT, HEX64, REVIEW_PROTOCOL } from "./constants";
import { isStockReview, roles, tag, tags } from "./events";
import { truthy } from "./guards";
import { isActor, ownerFromAddress, reviewActors } from "./model";
import { isOneOf } from "./standard/json";
import type { BundleDecisionKind, DiffIdentities, EventInput, Review, ReviewBundle, SignedEvent } from "./types";

export function parseBundle(event: SignedEvent | null | undefined): ReviewBundle | null {
  if (event?.kind !== 1 || roles(event).length !== 1 || roles(event)[0] !== "review-bundle") return null;
  const memberIds = tags(event, "e")
    .filter((value) => value[3] === "bundle-member" && HEX64.test(value[1]))
    .map((value) => value[1].toLowerCase());
  const repository = tag(event, "a");
  if (memberIds.length < 2 || new Set(memberIds).size !== memberIds.length || !ownerFromAddress(repository) || repository === null) {
    return null;
  }
  return {
    id: event.id,
    author: event.pubkey,
    repository,
    title: tag(event, "subject") || "JJ review bundle",
    memberIds,
    event,
  };
}

const BUNDLE_DECISIONS: readonly BundleDecisionKind[] = ["bundle-approval", "bundle-changes-requested"];
const isBundleDecision = (value: string): value is BundleDecisionKind => isOneOf(BUNDLE_DECISIONS, value);

export function bundleVerdictInput(bundle: ReviewBundle, members: readonly Review[], viewer: string | null | undefined, decision: BundleDecisionKind, content: string | null | undefined, diffIdentities: DiffIdentities | null = null): EventInput {
  if (!["bundle-approval", "bundle-changes-requested"].includes(decision)) {
    throw new Error("Unknown bundle decision.");
  }
  const body = String(content ?? "").trim();
  if (!body || body.length > 60_000) throw new Error("Write a bundle verdict summary.");
  if (members.length < 2 || !members.every((member) => isActor(reviewActors(member), viewer))) {
    throw new Error("Only a reviewer of every bundle member can submit a bundle verdict.");
  }
  const repository = bundle.repository;
  const channelId = members[0].channelId;
  if (!channelId || !members.every((member) => member.repoAddress === repository && member.channelId === channelId && COMMIT.test(member.commit ?? ""))) {
    throw new Error("Bundle members must share one repository and channel with valid current heads.");
  }
  if (diffIdentities) {
    for (const member of members) {
      const identity = diffIdentities[member.id];
      if (!identity || !/^(?:[0-9a-f]{64}|empty)$/.test(identity.diffHash ?? "")) {
        throw new Error("Compute every member's diff identity before submitting a bundle verdict.");
      }
      if (decision === "bundle-approval" && identity.opaqueBinary) {
        throw new Error("An opaque binary change requires a new review at the current head.");
      }
    }
  }
  const conversation = members[0].conversationId;
  return {
    kind: 9,
    content: body,
    tags: [
      ["h", channelId],
      ["e", bundle.id, "", "bundle"],
      ...(conversation ? [["e", conversation, "", "root"], ["e", conversation, "", "reply"]] : []),
      ["a", repository],
      ...[...new Set(members.flatMap((member) => [member.owner, member.author]))].map((pubkey) => ["p", pubkey]),
      ["t", REVIEW_PROTOCOL],
      ["t", decision],
      ...members.map((member) => ["member-head", member.id, member.commit]),
      ...(diffIdentities ? members.map((member) => ["member-diff", member.id, diffIdentities[member.id].diffHash]) : []),
    ],
  };
}

/** A bundle verdict as read back (bundleVerdict): whether it covers the members' current heads and who signed it. */
export type BundleVerdict = Readonly<{
  id: string;
  decision: BundleDecisionKind;
  current: boolean;
  carried: boolean;
  trusted: boolean;
  memberHeads: Readonly<{ id: string | undefined; commit: string }>[];
  memberVerdicts: string[];
  createdAt: number;
}>;

export function bundleVerdict(event: SignedEvent | null | undefined, bundle: ReviewBundle | null | undefined, members: readonly Review[], diffIdentities: DiffIdentities | null = null): BundleVerdict | null {
  if (!bundle || !event || ![1, 9].includes(event.kind)) return null;
  if (event.kind === 9 && !isStockReview(event)) return null;
  const decision = roles(event).filter(isBundleDecision);
  const associated = event.kind === 1
    ? event.tags.some((value) => value[0] === "e" && value[1] === bundle.id && value[3] === "root")
    : event.tags.some((value) => value[0] === "e" && value[1] === bundle.id && value[3] === "bundle") &&
      tags(event, "h").length === 1 && tag(event, "h") === members[0]?.channelId;
  if (decision.length !== 1 || tag(event, "a") !== bundle.repository || !associated) {
    return null;
  }
  const heads = tags(event, "member-head").map((value) => ({ id: value[1]?.toLowerCase(), commit: value[2] }));
  if (heads.length !== members.length || new Set(heads.map((head) => head.id)).size !== heads.length) {
    return null;
  }
  const byId = new Map<string | undefined, Review>(members.map((member) => [member.id, member]));
  if (heads.some((head) => !byId.has(head.id) || !COMMIT.test(head.commit ?? ""))) return null;
  const memberDiffs = new Map(tags(event, "member-diff").map((value) => [value[1]?.toLowerCase(), value[2]]));
  const current = heads.every((head) => {
    const member = byId.get(head.id);
    // Every head names a member: the check above returned otherwise.
    if (!member) return false;
    if (member.commit === head.commit) return true;
    const identity = diffIdentities?.[member.id];
    return Boolean(identity && memberDiffs.get(member.id) === identity.diffHash && !identity.opaqueBinary);
  });
  const trusted = members.every((member) => reviewActors(member).has(event.pubkey.toLowerCase()));
  return {
    id: event.id,
    decision: decision[0],
    current,
    carried: heads.some((head) => byId.get(head.id)?.commit !== head.commit) && current,
    trusted,
    memberHeads: heads,
    memberVerdicts: tags(event, "e")
      .filter((value) => value[3] === "member-verdict")
      .map((value) => value[1]),
    createdAt: event.created_at,
  };
}

/** The bundle verdicts among these events, newest first. */
export function newestBundleVerdicts(events: readonly SignedEvent[], bundle: ReviewBundle, members: readonly Review[], diffIdentities?: DiffIdentities) {
  return events.map((event) => bundleVerdict(event, bundle, members, diffIdentities)).filter(truthy).sort((a, b) => b.createdAt - a.createdAt);
}

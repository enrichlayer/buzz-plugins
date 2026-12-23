// A question record's history: the chain of revisions from its current head back to the revision that created it. An
// owned question (version 2, or an approval) is read only over a whole chain. The first valid answer in the chain
// counts, whatever the order or the times its revisions arrive with, so a chain with a gap says nothing about the state.
import type { ArtifactRevision } from "./questions-protocol";

/** Revisions a record may have after its creation. */
export const MAX_REVISIONS = 64;
/** A signed record's largest size, in UTF-8 bytes of its JSON. A larger revision settles nothing. */
const MAX_RECORD_BYTES = 65_536;
const ENVELOPE_TAGS = ["ar", "d", "h", "type", "op", "title", "root", "prev"];
const SIGNING_TAGS = ["auth", "client-id", "ms"];

/** A complete history: the creation, and the revisions after it, oldest first. */
export type RecordHistory = { creation: ArtifactRevision; chain: ArtifactRevision[] };

export function utf8Bytes(text: string): number {
  return new TextEncoder().encode(text).length;
}

/** Whether a revision, signed as the relay holds it, is within the record size limit. */
export function withinRecordSize(revision: ArtifactRevision): boolean {
  const { id, pubkey, createdAt, content, tags } = revision;
  // The signature is not kept on a revision; every one is 128 characters.
  return utf8Bytes(JSON.stringify({ id, pubkey, created_at: createdAt, kind: 45010, tags, content, sig: "0".repeat(128) })) <= MAX_RECORD_BYTES;
}

/** The revisions from head back along prev, as far as they were read (head first, at most limit of them). */
function ancestry(head: ArtifactRevision, revisions: readonly ArtifactRevision[], limit = Infinity): ArtifactRevision[] {
  const byId = new Map(revisions.map((revision) => [revision.id, revision]));
  const path: ArtifactRevision[] = [];
  const seen = new Set<string>();
  let cursor: ArtifactRevision | undefined = head;
  while (cursor && !seen.has(cursor.id) && path.length < limit) {
    seen.add(cursor.id);
    path.push(cursor);
    cursor = cursor.prev ? byId.get(cursor.prev) : undefined;
  }
  return path;
}

/** The revision that created head's record, when the read reached it. */
export function creationOf(head: ArtifactRevision, revisions: readonly ArtifactRevision[]): ArtifactRevision | null {
  const last = ancestry(head, revisions).at(-1);
  return last?.op === "create" ? last : null;
}

/**
 * The current head of a record: the one revision no other follows. With several, the one that follows (or is) the
 * channel's current revision; with none or more than one of those, null, as no time in an event can choose between them.
 */
export function currentHead(revisions: readonly ArtifactRevision[], current: ArtifactRevision | undefined): ArtifactRevision | null {
  const superseded = new Set(revisions.map((revision) => revision.prev));
  const leaves = revisions.filter((revision) => !superseded.has(revision.id));
  if (leaves.length === 1) return leaves[0];
  const following = current ? leaves.filter((leaf) => ancestry(leaf, revisions).some((revision) => revision.id === current.id)) : [];
  return following.length === 1 ? following[0] : null;
}

/**
 * The history of head, or null when it is not whole: a missing or repeated revision, more than MAX_REVISIONS of them,
 * a revision that moves, deletes, restores or detaches the record, or a tag the record does not have. An approval may
 * carry further tags, as long as its creation has them too (createdTags).
 */
export function recordHistory(head: ArtifactRevision, revisions: readonly ArtifactRevision[], { createdTags = false } = {}): RecordHistory | null {
  const path = ancestry(head, revisions, MAX_REVISIONS + 1);
  const creation = path.at(-1);
  if (creation?.op !== "create" || !creation.root) return null;
  const known = new Set([...ENVELOPE_TAGS, ...SIGNING_TAGS, ...createdTags ? creation.tags.map((tag) => tag[0]) : []]);
  for (const revision of path) {
    if (revision !== creation && revision.op !== "update") return null;
    if (revision.d !== creation.d || revision.h !== creation.h || revision.type !== creation.type || revision.root !== creation.root) return null;
    if (!revision.tags.every((tag) => known.has(tag[0]))) return null;
  }
  return { creation, chain: path.slice(0, -1).reverse() };
}

/** A JSON value as text that ignores the order of object keys, to compare two requests. */
export function canonicalJson(value: unknown): string {
  const sorted = (item: unknown): unknown => Array.isArray(item) ? item.map(sorted)
    : item !== null && typeof item === "object"
      ? Object.fromEntries(Object.entries(item).sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0).map(([key, entry]): [string, unknown] => [key, sorted(entry)]))
      : item;
  return JSON.stringify(sorted(value));
}

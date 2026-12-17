// A port of what Buzz desktop checks before it signs an event a plugin sends, for test/send-contract.test.mjs.
//
// A plugin's `session.outbox.send(input)` returns an id at once; Buzz desktop then signs the event with `relay_sign`
// (src-tauri/src/relay.rs), which first calls `validate_event` (src-tauri/src/relay/validation.rs). An event that fails
// there stays in the person's outbox as `delivery: "failed"` until someone retries or dismisses it, and the outbox
// refuses every send at 256 outstanding (src/features/relay/outbox.ts `MAX_PENDING`;
// docs/postmortems/2026-12-16-status-reports-filled-outbox.md). Only the rules for the kinds our plugins send are
// ported; a kind Buzz knows but this port does not fails as "not ported", and a kind Buzz has no rule for fails as
// "unknown to Buzz". Each rule names the Rust (or TypeScript) function and the Buzz tag it was read from.
//
// On each Buzz release (.agents/skills/buzz-release-check/SKILL.md): read validation.rs at the new tag against this
// port, update the rules that changed (a new entry in BUZZ_VALIDATION when they differ, sharing the rest), and add
// the tag with its hash. The hash makes the comparison one command:
//   git -C <buzz-app clone> show <tag>:src-tauri/src/relay/validation.rs | shasum -a 256

/**
 * The Buzz tags this port was read from, each with the sha256 of src-tauri/src/relay/validation.rs at that tag.
 * v1.0.19 is Stable Buzz, v1.0.20-preview.10 the newest preview (2026-12-17): validation.rs, relay.rs and the outbox's
 * write kinds (src/features/relay/native.ts `nativeWriteKinds`) are identical at both, so both use the same rules.
 */
export const BUZZ_VALIDATION = [
  { tag: "v1.0.19", validationSha256: "c833763704ded069b05d0da761504e9a9a1854479af28a69fd16d9ff6fa134b3" },
  { tag: "v1.0.20-preview.10", validationSha256: "c833763704ded069b05d0da761504e9a9a1854479af28a69fd16d9ff6fa134b3" },
];

const MAX_SAFE_INTEGER = 9_007_199_254_740_991;
// validation.rs :15, :21, :23 (v1.0.19).
const MESSAGE_CONTENT_BYTES = 32 * 1024;
const STATUS_TEXT_LIMIT = 100;
const FUTURE_SKEW_SECS = 300;
// crates/agent-controller/src/app_agent.rs :34 (v1.0.19, v1.0.20-preview.10).
const ARTIFACT_CONTENT_BYTES = 256 * 1024;
// src/features/relay/budget.ts :1 (v1.0.19, v1.0.20-preview.10).
const OUTBOX_INPUT_MAX_BYTES = 32 * 1024;

const utf8 = (text) => Buffer.byteLength(text, "utf8");

// `hex_key`, src-tauri/src/relay.rs :55 (v1.0.19): 64 lowercase hex digits.
const hexKey = (value) => typeof value === "string" && /^[0-9a-f]{64}$/.test(value);

// `valid_message_template`, validation.rs :280-348 (v1.0.19, "Match `validMessageTemplate` in
// browser-host/relay-broker.mjs"). Rust's `str::trim` and JavaScript's differ only on U+FEFF, which JavaScript trims.
function validMessageTemplate(event) {
  if (![7, 9, 40003].includes(event.kind) || !event.content.trim() || utf8(event.content) > MESSAGE_CONTENT_BYTES ||
      event.created_at > MAX_SAFE_INTEGER) return false;
  const hCount = event.tags.filter((tag) => tag[0] === "h" && typeof tag[1] === "string" && tag[1] !== "").length;
  if (hCount !== 1) return false;
  const references = event.tags.filter((tag) => tag[0] === "e");
  switch (event.kind) {
    case 40003: {
      const titles = event.tags.filter((tag) => tag[0] === "thread-title");
      return event.content === event.content.trim() && references.length === 1 && references[0].length === 2 &&
        hexKey(references[0][1]) &&
        event.tags.every((tag) => ["h", "e", "emoji", "client-id", "imeta", "thread-title"].includes(tag[0])) &&
        titles.every((tag) => tag.length === 2 && (tag[1] === "1" || tag[1] === "0")) && titles.length <= 1;
    }
    case 7:
      // `valid_reaction_content` (:275) is not ported: no plugin sends a reaction.
      throw new Error("kind 7 reaction content is not ported");
    case 9: {
      const canonical = (tag, marker) => tag.length === 4 && hexKey(tag[1]) && tag[2] === "" && tag[3] === marker;
      if (references.length === 0) return true;
      if (references.length === 1) return canonical(references[0], "reply");
      if (references.length === 2) {
        const [root, reply] = references;
        return canonical(root, "root") && canonical(reply, "reply") && root[1] !== reply[1];
      }
      return false;
    }
    default:
      return false;
  }
}

// `valid_status`, validation.rs :573-644 (v1.0.19, NIP-38 general user status, "mirrors `validStatusTemplate` in
// browser-host/user-status.mjs"). `valid_status_emoji_url` (:646) is not ported: no plugin sends an emoji tag, and
// one with a URL fails here as not ported rather than passing.
function validStatus(event, now) {
  if (event.kind !== 30315 || event.created_at > MAX_SAFE_INTEGER || event.created_at > now + FUTURE_SKEW_SECS ||
      event.tags.length > 3) return false;
  const keys = new Set();
  let hasGeneral = false;
  let emoji;
  let expiration;
  for (const tag of event.tags) {
    const key = tag[0];
    if (key === undefined) return false;
    if (!["d", "emoji", "expiration"].includes(key) || keys.has(key)) return false;
    keys.add(key);
    if (key === "d" && tag.length === 2) { if (tag[1] === "general") hasGeneral = true; }
    else if (key === "emoji" && tag.length === 2) emoji = tag[1];
    else if (key === "emoji" && tag.length === 3) throw new Error("a status emoji URL is not ported");
    else if (key === "expiration" && tag.length === 2) expiration = tag[1];
    else return false;
  }
  if (!hasGeneral) return false;
  const emojiText = emoji ?? "";
  if (event.content.length > STATUS_TEXT_LIMIT || emojiText.length > STATUS_TEXT_LIMIT ||
      /[\r\n]/.test(event.content) || /[\r\n]/.test(emojiText)) return false;
  if (emoji !== undefined && !emoji.trim()) return false;
  if (expiration !== undefined && (!/^[0-9]+$/.test(expiration) || Number(expiration) > MAX_SAFE_INTEGER)) return false;
  // "Clearing is a durable replacement without an expiration."
  return !!event.content.trim() || emoji !== undefined || expiration === undefined;
}

// The kinds `validate_event_at` (validation.rs :42-194, v1.0.19) has an arm for. A kind outside this list reaches its
// `_` arm: "This event is not supported by the packaged relay connection". 30360 is `scheduled::INSTRUCTION_KIND`
// (src-tauri/src/relay/scheduled.rs :9).
const KNOWN_KINDS = [22242, 0, 5, 7, 9, 40003, 1984, 9000, 9001, 9007, 9030, 9031, 9032, 20001, 20002, 20003, 28936,
  30030, 30175, 30178, 30177, 30315, 30360, 30620, 46020, 40010, 40011, 40100, 42000, 45010, 48103];

/**
 * `validate_event_at`, validation.rs :42 (v1.0.19, v1.0.20-preview.10), for one event template { kind, content, tags,
 * created_at }: null when Buzz would sign it, else { rule, error } with Buzz's error text.
 */
function validateEventAt(event, now) {
  switch (event.kind) {
    case 7: case 9: case 40003:
      return validMessageTemplate(event) ? null : { rule: "validation.rs valid_message_template", error: "Message rejected" };
    case 30315:
      return validStatus(event, now) ? null : { rule: "validation.rs valid_status", error: "Status rejected" };
    case 45010:
      // validation.rs :177-184.
      if (event.created_at > MAX_SAFE_INTEGER) return { rule: "validation.rs 45010 arm", error: "Malformed artifact event" };
      if (utf8(event.content) > ARTIFACT_CONTENT_BYTES) return { rule: "validation.rs 45010 arm", error: "Relay event is too large" };
      return null;
    default:
      if (KNOWN_KINDS.includes(event.kind)) throw new Error(`Buzz's rule for kind ${event.kind} is not ported to test/buzz-validation.mjs`);
      return { rule: "unknown to Buzz", error: "This event is not supported by the packaged relay connection" };
  }
}

// `nativeWriteKinds`, src/features/relay/native.ts :122-143 (v1.0.19, v1.0.20-preview.10), with `WORKFLOW_KINDS`
// (src/features/workflows/protocol.ts :10): the kinds the desktop outbox `supports` (outbox.ts :1443 v1.0.19, :1516
// v1.0.20-preview.10). 9007 is added only where the community can create channels (native.ts :1217).
const NATIVE_WRITE_KINDS = [48103, 30078, 7, 9, 1984, 9000, 9001, 30030, 30175, 30177, 30178, 30315, 40003, 40010, 40011,
  40100, 42000, 45010, 30620, 46020, 5];
// `CHANNEL_ROW_KINDS`, src/features/relay/membership.ts :10 (v1.0.19): the kinds the outbox gives an `ms` tag.
const CHANNEL_ROW_KINDS = [9, 40002, 40008, 40099, 48100, 48103];

/**
 * What the desktop outbox's `send` (outbox.ts `enqueue`, :1203-1343 v1.0.19, :1254-1396 v1.0.20-preview.10) does with a plugin's
 * input before `relay_sign`: refuses an unsupported kind, an empty kind 9 and an input over 32 KiB by throwing (no
 * outbox entry), else adds its `client-id` tag and, for a channel row, its `ms` tag. Catalog (30175/30178) and Canvas
 * (40100) size limits are not ported: no plugin sends them.
 * Returns { template } or { thrown }.
 */
export function outboxTemplate(input, now) {
  if (!Number.isInteger(input.kind) || input.kind < 0 || input.kind > 65535 || !NATIVE_WRITE_KINDS.includes(input.kind)) {
    return { thrown: "This relay connection cannot publish that event kind" };
  }
  if ([30175, 30178, 40100].includes(input.kind)) throw new Error(`the outbox's size rule for kind ${input.kind} is not ported`);
  if ((input.kind === 9 && !input.content.trim()) || utf8(JSON.stringify(input)) > OUTBOX_INPUT_MAX_BYTES) {
    return { thrown: "Message is empty or too large" };
  }
  const channelId = CHANNEL_ROW_KINDS.includes(input.kind) ? input.tags.find(([name]) => name === "h")?.[1] : undefined;
  const artifactDelete = input.kind === 45010 && input.tags.some(([name, value]) => name === "op" && value === "delete");
  return {
    template: {
      kind: input.kind, content: input.content, created_at: now,
      tags: [
        ...input.tags.map((tag) => [...tag]),
        ...(artifactDelete ? [] : [["client-id", "00000000-0000-4000-8000-000000000000"]]),
        ...(channelId ? [["ms", "0"]] : []),
      ],
    },
  };
}

/**
 * Whether Buzz at `tag` signs what a plugin sends. `via`: "outbox" (session.outbox.send, and session.messages.* and
 * conversation.publish, which send through it) or "agent" (an agent tool's client.publish: signed as the agent, not
 * through `relay_sign`; Buzz's checks there are unverified, so the desktop rule is applied to the template as published).
 * Returns { ok: true } or { ok: false, rule, error }.
 */
export function checkSend(tag, input, { via = "outbox", now = Math.floor(Date.now() / 1000) } = {}) {
  if (!BUZZ_VALIDATION.some((entry) => entry.tag === tag)) throw new Error(`no port of Buzz ${tag}`);
  let template = { ...input, created_at: now };
  if (via === "outbox") {
    const sent = outboxTemplate(input, now);
    if (sent.thrown) return { ok: false, rule: "outbox.ts send", error: sent.thrown };
    template = sent.template;
  }
  const refused = validateEventAt(template, now);
  return refused ? { ok: false, ...refused } : { ok: true };
}

// ---------------------------------------------------------------------------------------------------------------
// Buzz's message builders, for the sends a plugin makes through session.messages and conversation.publish: Buzz writes
// those events' tags, so the contract test runs the plugin's own call through these.

const MEDIA_TARGET_TAG = "buzz:media"; // src/features/relay/contracts.ts :120 (v1.0.19)

/**
 * `createMessages` (src/features/relay/messages.ts :68, identical at v1.0.19 and v1.0.20-preview.10): `send` (:634,
 * `messageTemplate` :504), `reply` (:817, `replyTemplate` :528) and `edit` (:875, inner `edit` :250), each handing its
 * input to `outbox.send`. Left out, as they add no `e` or `h` tag and no plugin passes their inputs: attachments
 * (`attachmentMessage`), custom emoji (`emojiTags`), composer tokens, model picks, a DM agent partner's `p` tag and
 * invocation tags. `find(id)` answers the message an edit names.
 */
export function buzzMessages(outbox, find = () => undefined) {
  const text = (content) => {
    const value = content.trim();
    if (!value) throw new Error("Message is empty");
    return value;
  };
  const mentionTags = (pubkeys) => {
    if (pubkeys.length > 32 || pubkeys.some((key) => !/^[0-9a-f]{64}$/.test(key))) throw new Error("Choose at most 32 valid mention recipients");
    return [...new Set(pubkeys)].map((key) => ["p", key]);
  };
  const referenceTags = (pubkeys) => {
    if (pubkeys.length > 32 || pubkeys.some((key) => !/^[0-9a-f]{64}$/.test(key))) throw new Error("Choose at most 32 valid mention references");
    return [...new Set(pubkeys)].map((key) => ["mention", key]);
  };
  const noAttachments = (attachments) => {
    if (attachments.length) throw new Error("attachments are not ported to test/buzz-validation.mjs");
  };
  return {
    send(channelId, content, mentions = [], attachments = [], _recovery, references = []) {
      if (!channelId) throw new Error("A channel is required");
      noAttachments(attachments);
      return outbox.send({ kind: 9, content: text(content), tags: [["h", channelId], ...mentionTags(mentions), ...referenceTags(references)] });
    },
    reply(channelId, rootId, content, mentions = [], attachments = [], parentId = rootId, references = [], _picks = {}, mediaTargetUrl, broadcast = false) {
      if (!channelId) throw new Error("A channel is required");
      if (!/^[0-9a-f]{64}$/.test(rootId)) throw new Error("A valid thread root is required");
      if (!/^[0-9a-f]{64}$/.test(parentId)) throw new Error("A valid reply parent is required");
      // `safeMessageUrl` (src/features/relay/message-content.ts), reduced to an http(s) URL check.
      if (mediaTargetUrl && !/^https?:\/\/\S+$/.test(mediaTargetUrl)) throw new Error("A valid media target is required");
      noAttachments(attachments);
      return outbox.send({
        kind: 9, content: text(content),
        tags: [
          ["h", channelId],
          ...(parentId === rootId ? [] : [["e", rootId, "", "root"]]),
          ["e", parentId, "", "reply"],
          ...(broadcast ? [["broadcast", "1"]] : []),
          ...mentionTags(mentions),
          ...referenceTags(references),
          ...(mediaTargetUrl ? [[MEDIA_TARGET_TAG, mediaTargetUrl]] : []),
        ],
      });
    },
    edit(messageId, content, attachmentSourceId) {
      const original = find(messageId);
      if (!original || ![9, 40002].includes(original.kind)) throw new Error("Load the message before editing it");
      const channelId = original.tags.find((tag) => tag[0] === "h")?.[1];
      if (!channelId) throw new Error("Message has no channel");
      const source = find(attachmentSourceId);
      if (!source) throw new Error("Reload the message before editing its attachments.");
      return outbox.send({
        kind: 40003, content: text(content),
        tags: [["h", channelId], ["e", messageId], ...source.tags.filter((tag) => tag[0] === "imeta")],
      });
    },
  };
}

/**
 * `publishOutgoing` (src/features/messages/outgoing-message.ts :68, v1.0.19), what `conversation.publish`
 * (src/features/conversation/service.tsx :601) does: a reply when the message names a thread root, else a send.
 */
export function buzzConversation() {
  return {
    publish(session, message) {
      return message.threadRootId
        ? session.messages.reply(message.channelId, message.threadRootId, message.text, message.recipients, message.attachments,
          message.parentId, message.references, message.picks, message.mediaTarget, message.broadcast)
        : session.messages.send(message.channelId, message.text, message.recipients, message.attachments, undefined,
          message.references, message.picks);
    },
  };
}

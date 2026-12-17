// @-mentions in the check-in dialog. The dialog's fields are plain text, so a picked person reads there as "@Name";
// the post writes each one as Buzz's own mention, `[@Name](nostr:npub…)` (block/buzz-app src/features/messages/
// message-edit.ts profileMentionLink), and hands Buzz their keys as the message's mentions, which notify them
// (src/features/relay/messages.ts send, the same at 1.0.19 and 1.0.20). Opening a posted check-in to edit it turns
// the links back into "@Name". An edit cannot add mentions (messages.edit takes none), so a name added in an edit
// links to the person without notifying them, as Buzz's own edit does.

/** One person who can be mentioned: their key (64 hex digits) and the name they go by. */
export type Mentionable = Readonly<{ pubkey: string; name: string }>;

const CHARSET = "qpzry9x8gf2tvdw0s3jn54khce6mua7l";

function polymod(values: readonly number[]): number {
  const gen = [0x3b6a57b2, 0x26508e6d, 0x1ea119fa, 0x3d4233dd, 0x2a1462b3];
  let chk = 1;
  for (const v of values) {
    const top = chk >>> 25;
    chk = ((chk & 0x1ffffff) << 5) ^ v;
    for (let i = 0; i < 5; i++) if ((top >>> i) & 1) chk ^= gen[i];
  }
  return chk;
}
const expand = (hrp: string) => [...hrp].map(c => c.charCodeAt(0) >> 5).concat(0, [...hrp].map(c => c.charCodeAt(0) & 31));

/** Regroups bits (8 to 5 when encoding, 5 to 8 when decoding); null when the input does not fit. */
function regroup(data: readonly number[], from: number, to: number, pad: boolean): number[] | null {
  let acc = 0, bits = 0;
  const out: number[] = [], max = (1 << to) - 1;
  for (const value of data) {
    acc = (acc << from) | value;
    bits += from;
    while (bits >= to) { bits -= to; out.push((acc >> bits) & max); }
  }
  if (pad) { if (bits) out.push((acc << (to - bits)) & max); }
  else if (bits >= from || ((acc << (to - bits)) & max)) return null;
  return out;
}

/** A key (64 hex digits) as an npub (NIP-19), or null for anything else. */
export function npubEncode(pubkey: string): string | null {
  if (!/^[0-9a-f]{64}$/i.test(pubkey)) return null;
  const bytes = Array.from({ length: 32 }, (_, i) => parseInt(pubkey.slice(2 * i, 2 * i + 2), 16));
  const data = regroup(bytes, 8, 5, true);
  if (!data) return null;
  const mod = polymod([...expand("npub"), ...data, 0, 0, 0, 0, 0, 0]) ^ 1;
  const checksum = [0, 1, 2, 3, 4, 5].map(i => (mod >>> (5 * (5 - i))) & 31);
  return "npub1" + [...data, ...checksum].map(d => CHARSET[d]).join("");
}

/** An npub's key (64 lowercase hex digits), or null when it is not a valid npub. */
export function npubDecode(npub: string): string | null {
  const text = npub.toLowerCase();
  if (!text.startsWith("npub1") || text.length !== 63) return null;
  const values = [...text.slice(5)].map(c => CHARSET.indexOf(c));
  if (values.some(v => v < 0) || polymod([...expand("npub"), ...values]) !== 1) return null;
  const bytes = regroup(values.slice(0, -6), 5, 8, false);
  return bytes && bytes.length === 32 ? bytes.map(b => b.toString(16).padStart(2, "0")).join("") : null;
}

/** Buzz's mention link for a name and key: the label's punctuation escaped, so a name never authors Markdown. */
export function mentionLink(name: string, pubkey: string): string | null {
  const npub = npubEncode(pubkey);
  if (!npub) return null;
  const label = ("@" + name).replace(/[\r\n]+/g, " ").replace(/[!-/:-?[-`{-~]/g, "\\$&");
  return `[${label}](nostr:${npub})`;
}

/** A mention link as Buzz writes it: an escaped label starting with @, then a nostr:npub target. */
const LINK = /\[((?:\\.|[^\]\\\n])*)\]\(nostr:(npub1[02-9ac-hj-np-z]{58})\)/gi;
const unescape = (label: string) => label.replace(/\\(.)/g, "$1");

/** Text for the dialog: each mention link read as its "@Name", and the people it names. */
export function mentionsToText(content: string): { text: string; people: Mentionable[] } {
  const people: Mentionable[] = [];
  const text = content.replace(LINK, (whole, label: string, npub: string) => {
    const name = unescape(label).replace(/^@/, "");
    const pubkey = npubDecode(npub);
    if (!pubkey || !name) return whole;
    if (!people.some(p => p.pubkey === pubkey && p.name === name)) people.push({ pubkey, name });
    return "@" + name;
  });
  return { text, people };
}

/** Text for display where Markdown is not drawn (the roster's blocker line): each mention link as its "@Name". */
export const plainMentions = (content: string) => mentionsToText(content).text;

/**
 * Markdown for the card: each mention link kept as a link with the same label, addressed to a new message for that
 * person (Buzz's own buzz://dm/new address, its newMessageLink). The card is drawn by Buzz's document Markdown, which
 * drops a nostr: address and shows the name as plain text, but keeps a Buzz link; so a mention reads as a link there
 * and opens a message to the person. Display only: the posted message is not changed. A Buzz that does not know the
 * address shows the name as text, as before.
 */
export const cardMentions = (content: string) => content.replace(LINK, (whole, label: string, npub: string) => {
  const pubkey = npubDecode(npub);
  return pubkey ? `[${label}](buzz://dm/new?to=${pubkey})` : whole;
});

/**
 * The post's text and the keys it mentions: each "@Name" of a known person, not inside a longer word, becomes Buzz's
 * mention link, whether it was picked from the list or typed ("@nico" for Nico: names match ignoring case). People
 * are tried in order, so a picked person wins over another with the same name; longer names go first, so "@Ann Lee"
 * is never read as "@Ann".
 */
export function textToMentions(text: string, known: readonly Mentionable[]): { content: string; mentions: string[] } {
  const mentions: string[] = [];
  const people = known.filter(p => p.name).map((p, i) => ({ ...p, i }))
    .sort((a, b) => b.name.length - a.name.length || a.i - b.i);
  if (!people.length) return { content: text, mentions };
  const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const pattern = new RegExp(`(^|[^\\w@])@(${people.map(p => escape(p.name)).join("|")})(?![\\w])`, "gi");
  const content = text.replace(pattern, (whole, before: string, name: string) => {
    const person = people.find(p => p.name === name) ?? people.find(p => p.name.toLowerCase() === name.toLowerCase());
    const link = person && mentionLink(person.name, person.pubkey);
    if (!person || !link) return whole;
    if (!mentions.includes(person.pubkey)) mentions.push(person.pubkey);
    return before + link;
  });
  return { content, mentions };
}

/** The "@query" being typed just before the caret, with where it starts, or null. */
export function mentionQuery(text: string, caret: number): { start: number; query: string } | null {
  const match = /(^|\s)@([^\s@]{0,40})$/.exec(text.slice(0, caret));
  return match ? { start: caret - match[2].length - 1, query: match[2] } : null;
}

/** The people whose name matches a query: names that start with it first, then names containing it, at most `limit`. */
export function matchPeople(people: readonly Mentionable[], query: string, limit = 6): Mentionable[] {
  const q = query.toLowerCase();
  const starts = people.filter(p => p.name.toLowerCase().startsWith(q));
  const contains = people.filter(p => !starts.includes(p) && p.name.toLowerCase().includes(q));
  return [...starts, ...contains].slice(0, limit);
}

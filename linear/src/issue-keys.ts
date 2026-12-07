// A bare issue key in a message (GRO-9399) becomes a link to that issue, through Buzz's inline renderers
// (ctx.conversation.registerInline): Buzz offers them plain message text only, never code, literal text or a written
// link, and the first renderer registered wins a range. A key is linked only when its prefix is a team key of the
// person's own Linear workspace, read once per Linear key (with the workspace's URL key, which the issue's address
// needs); nothing is read per issue key, and the issue itself loads only when opened. Without a Linear key, or on a
// Buzz without registerInline, messages are drawn as before.
//
// The workspace's name and team keys, never the Linear key, are also put in a window slot for Standups
// (standard/shared-slots.ts: TEAM_KEYS_KEY), which links the keys typed in a standup card with them: Buzz offers a
// plugin's own card to no inline renderer, so Linear cannot link them there itself. The slot is emptied when the
// Linear key goes or Linear is turned off, and is never filled on a Buzz without registerInline (nothing is read there).
//
// A link someone wrote to an issue is not drawn here: its short name and mark are el-unfurl's, in every message. A key
// has no link until this plugin makes one, so Buzz never offers it to el-unfurl, and it is drawn here to look the same,
// with the standard's copy of Linear's mark (standard/link-marks.ts).
//
// The link opens through the conversation's opener (the issue panel beside the conversation, as a Linear link does).
// Buzz's own link menu belongs to the links written in a message, which an inline renderer is not, so a right click
// gives the system's link menu.
import type { MouseEvent, ReactNode } from "react";
import { linearQuery } from "./client";
import { TEAM_KEYS } from "./queries";
import type { LinearRuntime } from "./runtime";
import { issueKeyRanges, linearIssueReferenceFromUrl } from "./standard/linear-links";
import { INTEGRATION_CHANGED, TEAM_KEYS_KEY, type SharedTeamKeys } from "./standard/shared-slots";
import { LINK_MARKS } from "./standard/link-marks";


/** The workspace and team keys read for one Linear key, and when. */
type TeamKeys = { credential: string; workspace: string; keys: ReadonlySet<string>; at: number };

/** How long a team list is used before it is read again (new teams appear after this). */
const TEAM_KEYS_FRESH_MS = 30 * 60 * 1000;
/** A message's written Linear issue links (an address in its text), whose keys are not linked again. */
const WRITTEN_LINK = /https:\/\/linear\.app\/[^\s<>()[\]"'`]+/gi;

/** The issue keys a message already links by address, remembered for the last few messages. */
const writtenKeys = new Map<string, ReadonlySet<string>>();
function linkedKeys(message: string): ReadonlySet<string> {
  let keys = writtenKeys.get(message);
  if (!keys) {
    keys = new Set([...message.matchAll(WRITTEN_LINK)].flatMap((match) => linearIssueReferenceFromUrl(match[0])?.id ?? []));
    writtenKeys.set(message, keys);
    for (const old of writtenKeys.keys()) { if (writtenKeys.size <= 200) break; writtenKeys.delete(old); }
  }
  return keys;
}

/**
 * An issue's key as el-unfurl draws a short link, and Buzz a link with an icon (bundled/links/InlineLink.tsx,
 * LinkLabel): Linear's mark, decorative, kept with the key's first character, then the rest. Its classes are styled by
 * KEY_LINK_CSS.
 */
function issueKeyText(h: LinearRuntime["h"], key: string): ReactNode[] {
  const lead = key.slice(0, 1);
  return [
    h("span", { className: "el-linear-key-lead" },
      h("svg", { className: "el-linear-key-icon", viewBox: "0 0 24 24", width: "1em", height: "1em", fill: "currentColor", "aria-hidden": "true", focusable: "false" },
        h("path", { d: LINK_MARKS.linear, fillRule: "evenodd" })),
      lead),
    key.slice(lead.length),
  ];
}

export function registerIssueKeys(rt: LinearRuntime): void {
  const { ctx, h } = rt;
  const conversation = ctx.conversation;
  if (typeof conversation?.registerInline !== "function") return;
  let known: TeamKeys | null = null;
  let loading: Promise<void> | null = null;
  let registered = false;
  let shared: SharedTeamKeys | undefined;

  /** Puts the workspace and its team keys in Standups' slot, or empties it; Standups is told only when they change. */
  function share(teams: TeamKeys | null) {
    const keys = teams ? [...teams.keys].sort() : [];
    if (teams ? shared?.workspace === teams.workspace && shared.keys.join() === keys.join() : !shared) return;
    if (teams) window[TEAM_KEYS_KEY] = shared = Object.freeze({ workspace: teams.workspace, keys: Object.freeze(keys) });
    else {
      if (window[TEAM_KEYS_KEY] === shared) delete window[TEAM_KEYS_KEY];
      shared = undefined;
    }
    window.dispatchEvent(new window.Event(INTEGRATION_CHANGED));
  }

  /** Reads the workspace and its team keys for the current Linear key; the renderer is registered once they are known. */
  function load() {
    const credential = rt.auth.key;
    if (!credential) { known = null; share(null); return; }
    if (loading) return;
    loading = linearQuery(rt.queryHost, credential, TEAM_KEYS, {}).then((data) => {
      if (credential !== rt.auth.key) return;
      known = { credential, workspace: data.organization.urlKey, keys: new Set(data.teams.nodes.map((team) => team.key)), at: Date.now() };
      share(known);
      // Registering redraws every message Buzz shows (its inline text follows the registry), so they link at once.
      if (!registered) register();
    }, () => { /* Unreadable now: keys stay text, and the next message drawn after TEAM_KEYS_FRESH_MS asks again. */ })
      .finally(() => { loading = null; });
  }
  /** The team keys for the current Linear key, or null; an old list is still used while a fresh one is read. */
  function current() {
    if (known && known.credential !== rt.auth.key) known = null;
    if (!known || Date.now() - known.at >= TEAM_KEYS_FRESH_MS) void load();
    return known;
  }

  /**
   * An issue key as a link to its issue, opened beside the conversation; a modified click is the browser's. Drawn as
   * el-unfurl draws an issue link (issueKeyText).
   */
  function IssueKeyLink({ text, open }: { text: string; open(target: string): boolean }) {
    const teams = current();
    if (!teams) return text;
    const url = `https://linear.app/${teams.workspace}/issue/${text}`;
    const activate = (event: MouseEvent<HTMLAnchorElement>) => {
      if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      if (open(url)) event.preventDefault();
    };
    return h("a", { href: url, title: url, target: "_blank", rel: "noopener noreferrer", className: "el-linear-key-link", onClick: activate },
      ...issueKeyText(h, text));
  }

  function register() {
    registered = true;
    conversation.registerInline({
      id: "linear-issue-keys", title: "Linear issue keys",
      matches: (content) => {
        const teams = content.reaction ? null : current();
        return teams ? issueKeyRanges(content.text, teams.keys, linkedKeys(content.message.content)) : [];
      },
      component: IssueKeyLink,
    });
  }

  rt.keyListeners.add(() => { known = null; share(null); load(); });
  ctx.effect?.(() => () => share(null));
  load();
}

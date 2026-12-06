// A review channel's tools: the form that requests a review, and the provider reviews linked in the channel.
import type { ChangeEvent, FormEvent } from "react";
import { HEX64 } from "./constants";
import { sha256 } from "./diff";
import { readConfirmedReviews, topLevelMessage } from "./discovery";
import { byTime } from "./events";
import { providerCall, providerLinks, type ForgeLink, type ProviderInbox, type ProviderInboxItem } from "./provider";
import { reviewOpenInput } from "./review-open";
import { styles } from "./styles";
import type { RelaySession } from "./types";
import type { ThreadViews } from "./thread";
import type { ReviewRuntime } from "./runtime";

/** The session's outbox, for a send that has no other check: a session that cannot write does not accept messages. */
const writableOutbox = (session: RelaySession) => {
  if (!session.outbox) throw new Error("This relay does not accept stock Buzz review messages.");
  return session.outbox;
};

// Stock Buzz cannot sign a review root, so the page queues one. The form is
// collapsed by default: opening a review is the common path, requesting a
// root is occasional and needs a worker to consume it.
type ChannelProps = Readonly<{ session: RelaySession; scope: string | undefined; channel: string }>;

export function createChannelTools(rt: ReviewRuntime, { OpenThreadButton }: Pick<ThreadViews, "OpenThreadButton">) {
  const { ctx, h } = rt;
  const { useEffect, useState } = rt.React;
  function ReviewOpenForm({ session, scope, channel, channelName }: ChannelProps & Readonly<{ channelName: string }>) {
    const [fields, setFields] = useState({
      repoAddress: "", subject: "", body: "", commit: "",
      mergeBase: "", branchName: "", clones: "", reviewers: "",
    });
    const [busy, setBusy] = useState(false);
    const [queued, setQueued] = useState("");
    const [error, setError] = useState("");
    type Field = keyof typeof fields;
    const update = (key: Field) => (change: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setFields((value) => ({ ...value, [key]: change.target.value }));
    const submit = async (change: FormEvent) => {
      change.preventDefault();
      setBusy(true);
      setError("");
      setQueued("");
      try {
        // A session that cannot write (no outbox) is a relay that does not accept review messages.
        if (!session.outbox?.supports?.(9)) throw new Error("This relay does not accept stock Buzz review messages.");
        const input = reviewOpenInput({
          viewer: session.viewer,
          channelId: channel,
          repoAddress: fields.repoAddress,
          subject: fields.subject,
          body: fields.body,
          commit: fields.commit,
          mergeBase: fields.mergeBase,
          branchName: fields.branchName,
          cloneUrls: fields.clones.split(/[\s,]+/).filter(Boolean),
          reviewers: fields.reviewers.split(/[\s,]+/).filter(Boolean),
        });
        const id = await session.outbox.send(input);
        setQueued(id);
      } catch (problem) {
        setError(problem instanceof Error ? problem.message : String(problem));
      } finally {
        setBusy(false);
      }
    };
    const field = (key: Field, label: string, extra: Readonly<{ placeholder?: string; maxLength?: number }> = {}) => h("label", { className: "el-review-field" }, label,
      h("input", { "aria-label": label, value: fields[key], onInput: update(key), style: styles.input, ...extra }));
    return h("details", { className: "el-review-open-root" },
      h("summary", null, "Request a review"),
      h("form", { style: { ...styles.row, alignItems: "end", margin: "12px 0 0" }, onSubmit: submit },
        h("p", { style: { ...styles.meta, width: "100%" } }, `Request a review in ${channelName}.`),
        field("repoAddress", "Repository address", { placeholder: `30617:${session.viewer ?? ""}:repository` }),
        field("subject", "Subject", { maxLength: 500 }),
        field("commit", "Head commit", { placeholder: "40–64 hex" }),
        field("mergeBase", "Merge base"),
        field("branchName", "Branch"),
        field("clones", "Clone URLs", { placeholder: "https://… or file:///…" }),
        field("reviewers", "Reviewer public keys"),
        h("label", { className: "el-review-field" }, "Description",
          h("textarea", { "aria-label": "Description", value: fields.body, onInput: update("body"), rows: 4, style: styles.input })),
        h("button", { type: "submit", "data-el-button": "outline", style: styles.button, disabled: busy }, busy ? "Queuing…" : "Request review")),
      error ? h("p", { role: "alert" }, error) : null,
      queued ? h("div", { className: "el-review-notice" },
        h("p", { role: "status" }, `Signed request ${queued} queued. A review worker turns it into the review root.`),
        HEX64.test(queued) && h(OpenThreadButton, { session, scope, channel, thread: queued }, "Open request thread")) : null);
  }

  function ChannelLinks({ session, scope, channel, refresh }: ChannelProps & Readonly<{ refresh: number }>) {
    const [inbox, setInbox] = useState<ProviderInbox | null>(null);
    const [enabled, setEnabled] = useState(false);
    const [filter, setFilter] = useState<"requested" | "authored" | "all">("requested");
    const [queued, setQueued] = useState<Readonly<Record<string, string>>>({});
    const [rows, setRows] = useState<readonly Readonly<{ thread: string; link: ForgeLink }>[]>([]);
    const [notice, setNotice] = useState("");
    useEffect(() => {
      let live = true;
      let pending = false;
      const load = async () => {
        if (pending) return;
        pending = true;
        try {
          const messages = await readConfirmedReviews(session, [{ kinds: [9], "#h": [channel], limit: 250 }]);
          const found = new Map();
          for (const event of messages.filter(e => topLevelMessage(e, channel)).sort(byTime)) {
            for (const link of providerLinks(event)) if (!found.has(link.url)) found.set(link.url, { thread: event.id, link });
          }
          if (live) { setRows([...found.values()].reverse()); setNotice(""); }
          if (enabled) {
            const snapshot = await providerCall(ctx.host, { viewer: session.viewer, action: "inbox" });
            if (live) setInbox(snapshot);
          }
        } catch { if (live) { setInbox(null); setNotice("Check the desktop review helper and channel access, then refresh."); } }
        finally { pending = false; }
      };
      void load();
      const timer = setInterval(() => { if (!document.hidden) void load(); }, 180000);
      return () => { live = false; clearInterval(timer); };
    }, [session, scope, channel, refresh, enabled]);
    async function start(item: ProviderInboxItem) {
      setQueued(q => ({ ...q, [item.url]: "Pending" }));
      try {
        const marker = "review-link-" + await sha256(item.url);
        const prior = await readConfirmedReviews(session, [{ kinds: [9], "#h": [channel], "#t": [marker], limit: 50 }]);
        const previous = prior.find(e => topLevelMessage(e, channel) && providerLinks(e).some(l => l.url === item.url));
        const id = previous?.id ?? await writableOutbox(session).send({ kind: 9, tags: [["h",channel],["t",marker]], content: item.url });
        const events = await readConfirmedReviews(session, [{ ids:[id], kinds:[9], "#h":[channel], limit: 1 }]);
        if (events.some(e => e.id === id && topLevelMessage(e,channel) && providerLinks(e).some(l => l.url === item.url)))
          setRows(rows => [{thread:id,link:item}, ...rows.filter(row => row.link.url !== item.url)]);
      } catch { setQueued(q => ({ ...q, [item.url]: "Check channel before retrying" })); }
    }
    const items = inbox?.items.filter(item => filter === "all" || item[filter]);
    return h("section", { "aria-label": "Linked reviews", style: { overflowWrap: "anywhere" } },
      !enabled && h("button", { "data-el-button":"outline", onClick: () => setEnabled(true) }, "Show my provider inbox"),
      enabled && !inbox && !notice && h("p", {role:"status"}, "Checking open reviews…"),
      inbox && h("div", null, h("h2", null, "Open on GitLab and GitHub"),
        h("div", {role:"group", "aria-label":"Provider reviews", "data-segments":""},
          ([["requested","Assigned to me"],["authored","Mine"],["all","All open"]] satisfies ["requested" | "authored" | "all", string][]).map(([key,text]) =>
            h("button", {key, "data-el-button":"outline","aria-pressed":key === filter,onClick:()=>setFilter(key)}, text))),
        // items is the inbox's, so it is there with the inbox.
        !items?.length && h("p",null,"No matching reviews in configured repositories."),
        items?.map(item => {
          const row = rows.find(row => row.link.url === item.url);
          return h("article", {key:item.url,className:"el-review-discussion"},
            h("strong",null,item.title), h("p",null,item.url),
            h("p",null,item.head.slice(0,12) + " · " + (item.reviewers.join(", ") || "No reviewers assigned")),
            row ? h(OpenThreadButton,{session,scope,channel,thread:row.thread},"Open thread") :
              inbox.destination?.channel === channel && scope === inbox.destination.relay + ":" + session.viewer && h("button",{"data-el-button":"outline",disabled:!!queued[item.url],onClick:()=>start(item)},
                queued[item.url] || "Post link to #reviews"));
        })),
      rows.length > 0 && h("h2", null, "Recent provider threads"),
      notice && h("p", { role: "status" }, notice),
      rows.map(({ thread, link }) => h("div", { key: link.url, style: styles.row },
        h(OpenThreadButton, { session, scope, channel, thread }, link.name + " · " + link.repo + " · " + link.number))));
  }
  return { ReviewOpenForm, ChannelLinks };
}
export type ChannelTools = ReturnType<typeof createChannelTools>;

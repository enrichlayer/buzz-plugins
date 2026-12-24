// Evidence: the work panel's evidence view (captures, files and review links attached or linked in the thread, with a
// category filter), one capture's preview, a reply about a capture, and the panel a capture reply opens.
import type { Dispatch, FormEvent, RefObject, SetStateAction } from "react";
import {
  CAPTURE_PANEL,
  captureReplyTime,
  captureTime,
  evidenceCategoryOrder,
  evidencePickerLabels,
  isCaptureDocument,
  isCaptureReply,
  readCaptureDocument,
  uniqueCaptureKind,
  workEvidenceItems,
  type EvidenceItem,
} from "./capture";
import { HEX_64 } from "./constants";
import type { AccessoryProps, ChannelRow, CodingPanelProps, CodingSession, ThreadReader, ThreadSnapshot } from "./host";
import { parseStringList } from "./json";
import { workMessageLink, type MessageLink } from "./message-links";
import { threadTitle } from "./plan-views";
import { readConfirmed, waitForOutboxDelivery } from "./questions-buzz";
import type { CodingRuntime } from "./runtime";
import { createChoiceList } from "./standard/choice-list";
import { messageOf, thrownField } from "./standard/errors";
import type { HostPanelContext } from "./standard/host";
import { fieldOf, isOneOf } from "./standard/json";

/** The work panel's evidence view: the category filter and the item shown. */
export type EvidenceSelection = { filter: string | null; item: EvidenceItem | null | undefined };
/** A work-panel draft of a reply about a capture, with its delivery once sent. */
type CaptureDraft =
  | { state: "editing" | "sending"; text: string; seconds: number | null; id?: string | undefined }
  | { state: "queued" | "unknown"; text: string; seconds: number | null; id: string };
type CaptureStore = {
  get(key: string): CaptureDraft | undefined;
  set(key: string, value: CaptureDraft | undefined): void;
  subscribe(listener: () => void): () => void;
};

/** The key of a capture's draft: its thread and the capture. */
function captureKey(channelId: string, root: string, itemKey: string): string {
  return JSON.stringify([channelId, root, itemKey]);
}

export function createEvidenceViews({ ctx, React, h, useConnection, useThreadRead }: CodingRuntime) {
  const ChoiceList = createChoiceList(ctx);
  /** A Retry button that reads a thread again. */
  function retryButton(reader: RefObject<ThreadReader | null>) {
    return h("button", { type: "button", onClick: () => void reader.current?.refresh().catch(() => {}) }, "Retry");
  }

  // Drafts belong to the connected viewer session, thread and attached capture.
  // Keep pending delivery with the draft when the operator switches panes.
  const captureDrafts = new WeakMap<CodingSession, CaptureStore>();
  function captureStore(session: CodingSession): CaptureStore {
    const existing = captureDrafts.get(session);
    if (existing) return existing;
    const drafts = new Map<string, CaptureDraft>(), listeners = new Set<() => void>();
    const store: CaptureStore = {
      get: (key) => drafts.get(key),
      set(key, value) {
        if (value) drafts.set(key, value); else drafts.delete(key);
        for (const listener of listeners) listener();
      },
      subscribe(listener) { listeners.add(listener); return () => listeners.delete(listener); },
    };
    captureDrafts.set(session, store);
    return store;
  }
  function CaptureDiscussion({ session, channelId, root, item, media, reader, description }: {
    session: CodingSession; channelId: string; root: string; item: EvidenceItem; media: RefObject<HTMLMediaElement | null>;
    reader: RefObject<ThreadReader | null>; description?: string | undefined;
  }) {
    const store = captureStore(session);
    const key = captureKey(channelId, root, item.key);
    const draft = React.useSyncExternalStore(store.subscribe, () => store.get(key));
    const [notice, setNotice] = React.useState("");
    const trigger = React.useRef<HTMLButtonElement>(null), input = React.useRef<HTMLTextAreaElement>(null), focus = React.useRef<"draft" | "trigger" | null>(null);
    const active = draft?.state === "editing";
    function begin() {
      if (store.get(key)) return;
      const video = item.kind === "video" && media.current;
      if (video && !video.paused) video.pause();
      const seconds = video && Number.isFinite(video.currentTime) ? video.currentTime : null;
      setNotice("");
      focus.current = "draft";
      store.set(key, { state: "editing", text: "", seconds });
    }
    React.useLayoutEffect(() => {
      if (focus.current === "draft" && active) input.current?.focus();
      if (focus.current === "trigger" && !draft) trigger.current?.focus();
      focus.current = null;
    }, [active, Boolean(draft)]);
    function delivered(id: string | undefined) {
      if (store.get(key)?.id !== id) return;
      store.set(key, undefined);
      setNotice("Reply sent.");
    }
    async function checkDelivery(entry: CaptureDraft & { id: string }) {
      try {
        const rows = await readConfirmed(session, [{ ids: [entry.id], kinds: [9], "#h": [channelId], limit: 1 }]);
        if (rows.some((event) => event.id === entry.id && event.pubkey === session.viewer)) {
          delivered(entry.id);
          return;
        }
      } catch { /* A missing receipt leaves the original send pending. */ }
      if (store.get(key)?.id !== entry.id) return;
      const pending = session.outbox?.snapshot().find((event) => event.event.id === entry.id);
      if (pending?.delivery === "failed" || pending?.refused) {
        setNotice(pending.error || "Buzz could not send this reply.");
        store.set(key, { text: entry.text, seconds: entry.seconds, state: "editing" });
      } else store.set(key, { ...entry, state: "unknown" });
    }
    async function send(event: FormEvent<HTMLFormElement>) {
      event.preventDefault();
      const current = store.get(key);
      if (!current || current.state !== "editing" || !current.text.trim()) return;
      const source = reader.current?.snapshot();
      const row = source?.target;
      if (ctx.relay.snapshot().session !== session || source?.status === "error" || source?.targetStatus !== "ready" || row?.id !== item.messageId ||
        row.audience === "agents" || row.channelId !== channelId || (row.threadRootId ?? row.id) !== root ||
        uniqueCaptureKind(row, item.url) !== item.kind) {
        setNotice("This capture is no longer available to reply to.");
        return;
      }
      const content = (current.seconds === null ? "" : "[" + captureTime(current.seconds) + "] ") + current.text.trim();
      let id: string | undefined;
      const enqueue = () => {
        const mentions = HEX_64.test(row.authorId) && row.authorId !== session.viewer ? [row.authorId] : [];
        id = session.messages.reply(channelId, root, content, mentions, [], row.id, [], {}, item.url);
        store.set(key, { ...current, state: "sending", id });
        return id;
      };
      try {
        setNotice("");
        store.set(key, { ...current, state: "sending" });
        if (session.outbox) {
          await waitForOutboxDelivery(session.outbox, enqueue);
          delivered(id);
        } else {
          const queued = enqueue();
          store.set(key, { ...current, state: "queued", id: queued });
        }
      } catch (error) {
        if (id && thrownField(error, "delivery") !== "failed") { await checkDelivery({ ...current, id }); return; }
        store.set(key, { ...current, state: "editing" });
        // An Error's message is text already.
        setNotice(String(messageOf(error) || "Buzz could not send the reply."));
      }
    }
    if (!draft) return h(React.Fragment, null,
      h("button", { type: "button", ref: trigger, onClick: begin, "aria-label": `Discuss ${description || item.label}` }, "Discuss this capture"),
      notice && h("small", { role: "status" }, notice));
    if (!active) return h("p", { role: "status" }, draft.state === "unknown" ? "Buzz has not confirmed this reply. " :
      draft.state === "queued" ? "Reply queued in Buzz. " : "Sending reply…",
      (draft.state === "queued" || draft.state === "unknown") && h("button", { type: "button", onClick: () => checkDelivery(draft) }, "Check delivery"));
    return h("form", { className: "el-capture-discussion", onSubmit: send },
      h("label", null, "Reply about ", item.label, draft.seconds !== null ? " at " + captureTime(draft.seconds) : "",
        h("textarea", { ref: input, rows: 3, maxLength: 8000, value: draft.text,
          onInput: (event) => store.set(key, { ...draft, text: event.currentTarget.value }) })),
      h("button", { type: "submit", disabled: !draft.text.trim() }, "Send reply"),
      h("button", { type: "button", onClick: () => { focus.current = "trigger"; store.set(key, undefined); setNotice(""); } }, "Cancel"),
      notice && h("small", { role: "status" }, notice));
  }

  function EvidencePreview({ session, channelId, root, item, openMedia, messageLink, documents, snapshot, reader, seconds, description }: {
    session: CodingSession; channelId: string; root: string; item: EvidenceItem; openMedia?: HostPanelContext["openMedia"];
    messageLink?: MessageLink | undefined; documents: ReadonlyMap<string, unknown>; snapshot: ThreadSnapshot | null;
    reader: RefObject<ThreadReader | null>; seconds?: number | null | undefined; description?: string | undefined;
  }) {
    const [failed, setFailed] = React.useState(false);
    const media = React.useRef<HTMLMediaElement>(null);
    const row = snapshot?.targetStatus === "ready" && snapshot.target;
    if (snapshot?.status === "error" || snapshot?.targetStatus === "error") return h("p", { role: "status" },
      "Could not load the attachment. ", retryButton(reader));
    if (!row && snapshot?.targetStatus !== "unavailable") return h("p", { role: "status" }, "Loading attachment…");
    const current = row && row.audience !== "agents" && row.channelId === channelId && (row.id === root || row.threadRootId === root) &&
      row.id === item.messageId && workEvidenceItems(row, documents).find((entry) => entry.key === item.key);
    if (!current) return h("p", { role: "status" }, "This evidence is no longer available in this thread.");
    if (current.kind === "review") return h("figure", null, h("figcaption", null, current.label),
      h("a", { className: "el-evidence-link", href: current.url, target: "_blank", rel: "noopener noreferrer" }, "Open full evidence review"));
    if (current.kind === "file") return h("figure", null, h("figcaption", null, current.label),
      // Only the work panel shows files, and it passes messageLink.
      h("a", { className: "el-evidence-link", ...messageLink?.(row.id) }, "View file in chat"));
    const attachment = row.attachments.find((file) => file.url === current.url && file.kind === current.kind);
    // current is one of this row's attachments (workEvidenceItems), so this finds it.
    if (!attachment) return h("p", { role: "status" }, "This evidence is no longer available in this thread.");
    const src = session.media(attachment.url);
    const name = current.label;
    const caption = description || name;
    if (!src || failed) return h("p", { role: "status" }, "Buzz could not display ", name, ". ",
      src && h("button", { type: "button", onClick: () => setFailed(false) }, "Retry preview"));
    return h("figure", null,
      h("figcaption", null, caption, attachment.name && !caption.includes(attachment.name) && h("small", { className: "el-evidence-filename" }, attachment.name)),
      h("div", { className: "el-evidence-actions" },
        openMedia && attachment.kind !== "audio" && h("button", { type: "button", onClick: () => openMedia(row.id, attachment) }, "Open in viewer"),
        ["image", "video"].includes(attachment.kind) && h(CaptureDiscussion, { session, channelId, root, item: current, media, reader, description })),
      attachment.kind === "image"
      ? h("img", { src, alt: name, onError: () => setFailed(true) })
      : h(attachment.kind, { src, ref: media, controls: true, preload: "metadata", "aria-label": name, onError: () => setFailed(true),
        onLoadedMetadata: (event) => {
          const time = seconds ?? captureStore(session).get(captureKey(channelId, root, item.key))?.seconds;
          if (time != null && Number.isFinite(time)) event.currentTarget.currentTime = time;
        } }));
  }
  function useCaptureDocuments(session: CodingSession, posts: readonly ChannelRow[]) {
    const urls = new Set(posts.flatMap((post) => (post.attachments ?? []).filter(isCaptureDocument).map((file) => file.url)));
    const sources = JSON.stringify([...urls].sort());
    const [documents, setDocuments] = React.useState(() => new Map<string, unknown>());
    const [retry, setRetry] = React.useState(0);
    const cache = React.useRef(new Map<string, unknown>());
    React.useEffect(() => {
      const controller = new AbortController();
      const current = cache.current;
      const wanted = new Set(parseStringList(sources));
      for (const url of current.keys()) if (!wanted.has(url)) current.delete(url);
      if (current.size !== documents.size) setDocuments(new Map(current));
      async function load() {
        for (const url of wanted) {
          if (current.has(url)) continue;
          let doc: unknown;
          try {
            const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(12000)]);
            doc = await readCaptureDocument(session, url, signal);
          }
          catch { doc = null; }
          if (controller.signal.aborted) return;
          current.set(url, doc);
          setDocuments(new Map(current));
        }
      }
      void load();
      return () => controller.abort();
    }, [session, sources, retry]);
    const loading = [...urls].some((url) => !documents.has(url));
    const failed = [...urls].filter((url) => documents.has(url) && !documents.get(url));
    function retryMetadata() {
      for (const url of failed) cache.current.delete(url);
      setDocuments(new Map(cache.current));
      setRetry((count) => count + 1);
    }
    return { documents, loading, failed, retryMetadata };
  }
  function WorkEvidence({ session, channelId, root, openMedia, selection, select, messageLink }: {
    session: CodingSession; channelId: string; root: string; openMedia?: HostPanelContext["openMedia"];
    selection: EvidenceSelection; select: Dispatch<SetStateAction<EvidenceSelection>>; messageLink: MessageLink;
  }) {
    const { snapshot, reader } = useThreadRead(session, channelId, root, false);
    const rows = [...(snapshot?.replies ?? [])].reverse();
    if (snapshot?.root) rows.push(snapshot.root);
    const posts = rows.filter((row) => row.channelId === channelId && (row.id === root || row.threadRootId === root) &&
      row.audience !== "agents");
    const { filter, item } = selection;
    // An exact read keeps the selected capture and its metadata together as chat advances.
    const exact = useThreadRead(session, channelId, item?.messageId, true);
    const retained = exact.snapshot?.targetStatus === "ready" && exact.snapshot.target;
    if (retained && retained.id === item?.messageId && retained.channelId === channelId && retained.audience !== "agents" &&
        (retained.threadRootId === root || retained.id === root) && !posts.some((row) => row.id === retained.id)) posts.push(retained);
    const { documents, loading, failed, retryMetadata } = useCaptureDocuments(session, posts);
    const files = posts.flatMap((row) => workEvidenceItems(row, documents));
    if (item && !files.some((file) => file.key === item.key)) files.push(item);
    const categories = [...new Set(files.flatMap((file) => file.categories))].sort(evidenceCategoryOrder);
    const category = isOneOf(categories, filter) || loading ? filter : null;
    const visible = category ? files.filter((file) => file.categories.includes(category)) : files;
    const active = visible.find((file) => file.key === item?.key) ?? visible[0];
    React.useEffect(() => {
      if (loading) return;
      if (active?.key !== item?.key || filter !== category || (active && item &&
        (active.label !== item.label || active.categories.join() !== item.categories.join()))) {
        select({ filter: category, item: active ?? null });
      }
    }, [loading, active?.key, active?.label, active?.categories.join(), category, filter, item, select]);
    const pickerLabels = evidencePickerLabels(visible, category);
    const categoryGroups: [string, string[]][] = [
      ["Device", categories.filter((name) => ["Desktop", "Tablet", "Mobile", "iOS simulator"].includes(name))],
      ["Evidence", categories.filter((name) => !["Desktop", "Tablet", "Mobile", "iOS simulator"].includes(name))],
    ];
    const title = snapshot?.root?.id === root && snapshot.root.channelId === channelId && snapshot.root.audience !== "agents" ? threadTitle(snapshot.root) : null;
    const activeIndex = visible.findIndex((entry) => entry.key === active?.key);
    const displayLabel = pickerLabels[activeIndex];
    const description = displayLabel && pickerLabels.filter((label) => label === displayLabel).length > 1
      ? `${displayLabel} · item ${activeIndex + 1} of ${visible.length}` : displayLabel;
    function chooseCategory(next: string | null) {
      const first = !next || active?.categories.includes(next) ? active : files.find((entry) => entry.categories.includes(next));
      select({ filter: next, item: first });
    }
    return h(React.Fragment, null,
      title && h("h2", { className: "el-work-thread-name" }, title),
      categories.some((value) => value !== "Other evidence") && h(React.Fragment, null,
      h("label", { className: "el-evidence-filter" }, "Filter evidence",
        h(ChoiceList, { label: "Filter evidence", captioned: true, value: category ?? "", onValueChange: (next) => chooseCategory(next || null),
          options: [{ value: "", label: "All evidence" }],
          groups: categoryGroups.filter(([, values]) => values.length).map(([label, values]) => ({ label, options: values.map((name) => ({ value: name, label: name })) })) })),
      h("div", { className: "el-evidence-categories", role: "group", "aria-label": "Evidence category" },
        [null, ...categories].map((value) => h("button", { key: value ?? "all", type: "button", "aria-pressed": category === value,
          onClick: () => chooseCategory(value) }, value ?? "All evidence")))),
      loading && h("small", { role: "status" }, "Reading capture metadata…"),
      failed.length > 0 && h("p", { role: "status" }, "Could not read capture metadata. ",
        h("button", { type: "button", onClick: retryMetadata }, "Retry metadata")),
      visible.length > 1 && h("label", { className: "el-evidence-picker" }, "Evidence item", h(ChoiceList, { label: "Evidence item", captioned: true, value: active.key,
        onValueChange: (next) => select({ filter: category, item: visible.find((file) => file.key === next) }),
        options: visible.map((file, i) => ({ value: file.key, label: (i + 1) + ". " + pickerLabels[i] })) })),
      active && h(EvidencePreview, { key: active.key, session, channelId, root, item: active, openMedia, messageLink, documents, description,
        snapshot: active.messageId === item?.messageId ? exact.snapshot : null, reader: exact.reader }),
      snapshot?.status === "error" ? h("p", { role: "status" }, "Could not load this thread’s evidence. ", retryButton(reader))
        : !active && h("p", { role: "status" }, !snapshot || snapshot.status !== "ready" ? "Loading evidence…"
          : snapshot.canLoadMore || snapshot.limited ? "No evidence in the loaded messages." : "No evidence attached or linked in this thread yet. Images, recordings and review links shared in its messages appear here."),
      snapshot?.canLoadMore && h("button", { type: "button", disabled: snapshot.status === "loading",
        onClick: () => void reader.current?.loadMore().catch(() => {}) }, "Load more messages"));
  }
  function CaptureReplyAccessory({ message, session, open }: Pick<AccessoryProps, "message" | "session" | "open">) {
    const [error, setError] = React.useState(false);
    const btnRef = React.useRef<HTMLButtonElement>(null);
    const viewer = typeof fieldOf(session, "viewer") === "string" ? String(fieldOf(session, "viewer")) : "";
    const isOwn = Boolean(viewer && message && message.authorId === viewer && !fieldOf(message, "workflowOwnerId"));
    React.useLayoutEffect(() => {
      const el = btnRef.current;
      if (!el) return;
      const sync = () => {
        let inViewerBubble = false;
        for (let p = el.parentElement; p; p = p.parentElement) {
          if (p.hasAttribute("data-viewer-message")) { inViewerBubble = true; break; }
        }
        const root = el.ownerDocument?.documentElement;
        const compact = root?.getAttribute("data-message-density") === "compact";
        const right = (inViewerBubble || (isOwn && Boolean(el.closest?.("[class*='viewerAligned']")))) && !compact;
        if (right) {
          el.style.alignSelf = "flex-end";
          el.style.marginInlineStart = "auto";
        } else {
          el.style.removeProperty("align-self");
          el.style.removeProperty("margin-inline-start");
        }
      };
      sync();
      const Obs = el.ownerDocument?.defaultView?.MutationObserver;
      if (!Obs || !el.ownerDocument?.documentElement) return;
      const obs = new Obs(sync);
      obs.observe(el.ownerDocument.documentElement, { attributes: true, attributeFilter: ["data-message-density"] });
      return () => obs.disconnect();
    }, [isOwn]);
    if (!isCaptureReply(message)) return null;
    const time = captureReplyTime(message.content);
    return h(React.Fragment, null, h("button", { ref: btnRef, type: "button", onClick: () => setError(!open(CAPTURE_PANEL + message.id)) },
      time === null ? "Open capture" : "Open capture at " + captureTime(time)),
      error && h("small", { role: "status" }, "Could not open this capture here. Reopen its thread and try again."));
  }
  function DiscussedCapture({ target, context, close }: CodingPanelProps) {
    const connection = useConnection();
    if (connection.status !== "ready" || !context?.rootId) return h("p", { role: "status" }, "Open this reply in its Buzz thread.");
    return h(DiscussedCaptureBody, { key: JSON.stringify([connection.scope, connection.generation, context.channelId, context.rootId, target]),
      session: connection.session, scope: connection.scope, close, channelId: context.channelId, root: context.rootId, openMedia: context.openMedia, noteId: target.slice(CAPTURE_PANEL.length) });
  }
  function DiscussedCaptureBody({ session, scope, close, channelId, root, noteId, openMedia }: {
    session: CodingSession; scope: string | undefined; close: () => void; channelId: string; root: string; noteId: string;
    openMedia?: HostPanelContext["openMedia"];
  }) {
    const [openError, setOpenError] = React.useState("");
    const note = useThreadRead(session, channelId, noteId, true);
    // Absent as undefined rather than false: every read below treats the two alike.
    const reply = note.snapshot?.targetStatus === "ready" ? note.snapshot.target : undefined;
    const valid = reply?.id === noteId && reply.channelId === channelId && reply.threadRootId === root &&
      reply.audience !== "agents" && isCaptureReply(reply);
    const source = useThreadRead(session, channelId, valid ? reply.replyParentId : null, true);
    const row = source.snapshot?.targetStatus === "ready" ? source.snapshot.target : undefined;
    const readable = valid && row?.id === reply.replyParentId && row.channelId === channelId &&
      (row.threadRootId ?? row.id) === root && row.audience !== "agents";
    const { documents } = useCaptureDocuments(session, readable ? [row] : []);
    const kind = readable && uniqueCaptureKind(row, reply.mediaTargetUrl);
    const item = readable && (kind === "image" || kind === "video") && workEvidenceItems(row, documents)
      .find((file) => file.url === reply.mediaTargetUrl && file.kind === kind);
    const failed = [note, ...(valid ? [source] : [])].find(({ snapshot }) => snapshot?.status === "error" || snapshot?.targetStatus === "error");
    if (failed) return h("p", { role: "status" }, "Could not load this capture. ", retryButton(failed.reader));
    const loading = [note, ...(valid ? [source] : [])].some(({ snapshot }) => !snapshot || snapshot.targetStatus === "loading");
    if (loading) return h("p", { role: "status" }, "Loading capture…");
    if (!item) return h("p", { role: "status" }, "This capture is no longer available in this thread.");
    return h("section", { className: "el-work-details", "data-el-choice": "", "aria-label": "Referenced capture" },
      h("blockquote", null, threadTitle(reply)),
      h("a", { className: "el-evidence-link", ...workMessageLink(ctx, { session, scope, channelId, root, messageId: noteId, close, setOpenError }) }, "Back to reply in thread"),
      openError && h("p", { role: "alert" }, openError),
      h(EvidencePreview, { key: item.key, session, channelId, root, item, openMedia, documents,
        snapshot: source.snapshot, reader: source.reader, seconds: item.kind === "video" ? captureReplyTime(reply.content) : null }));
  }

  return { WorkEvidence, CaptureReplyAccessory, DiscussedCapture };
}

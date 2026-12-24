// A review's workspace: its head, bundle, checks and decisions, the diff read from the hosted repository or a local
// checkout, and its visual review.
import type { ChangeEvent, ReactNode } from "react";
import { newestBundleVerdicts, parseBundle, type BundleVerdict } from "./bundles";
import type { DecisionViews } from "./decisions";
import { computeDiffIdentity, parseDiff, searchDiff, sha256 } from "./diff";
import type { DiffView, LineDrafts, Verification } from "./diff-view";
import type { FileViews } from "./file-list";
import {
  type ScopedReviewFilter, readConfirmedReviews, readFeedMemberHistory, readReviewById, resolveReviewThread, reviewUpdateFilters,
  verifyReviewConversation,
} from "./discovery";
import { tag } from "./events";
import { inChannel, isActor, reviewActors, reviewEventInput, reviewModel, sameAnchor } from "./model";
import { loadReviewDiff } from "./provider";
import type { ReviewRuntime } from "./runtime";
import { statusForReview } from "./service-keys";
import { errorText } from "./standard/errors";
import { plainFieldOf } from "./standard/json";
import { readStored, writeStored } from "./standard/storage";
import { markFileViewed, readCheckouts, viewedFiles, writeCheckout } from "./storage";
import { styles } from "./styles";
import type { DiffFile, DiffIdentities, DiffIdentity, EventInput, Review, ReviewBundle, RelaySession, SignedEvent } from "./types";
import * as VisualReview from "./visual-review";
import type { FeedbackAction, FeedbackSubmission, VisualDrafts, VisualFeedback } from "./visual-review/types";

/** Where this device remembers the diff layout: "split" or "unified". */
const DIFF_LAYOUT_STORAGE = "enrichlayer.review.diff-layout.v1";
/** A repository's remembered checkout directory (writeCheckout stores only strings). */
const checkoutDirectory = (value: unknown) => typeof value === "string" ? value : "";
/** A loading error's diagnostic (loadLocalDiff puts the checkout's own output in `detail`). */
const errorDetail = (error: unknown) => {
  const detail = plainFieldOf(error, "detail");
  return typeof detail === "string" ? detail : undefined;
};


/** A review workspace: the review root it shows and where it was opened from. */
export type WorkspaceProps = Readonly<{
  root: SignedEvent;
  session: RelaySession;
  scope: string | undefined;
  onBack(): void;
  onOpenMember(root: SignedEvent): void;
  servicePubkeys: ReadonlySet<string>;
  developmentKeys: boolean;
  statusEvents: readonly SignedEvent[];
  initialView?: "changes" | "visual";
  threadId?: string | null;
  backLabel?: string;
  threadAction?: ReactNode;
  publishUnavailable?: boolean;
}>;
/** What the workspace has read: the review, its bundle and the events behind them, or why reading failed. */
type WorkspaceSnapshot = Readonly<{
  status: "loading" | "refreshing" | "ready" | "error";
  model?: Review;
  members?: readonly Review[];
  verdicts?: readonly BundleVerdict[];
  related?: readonly SignedEvent[];
  viewer?: string | undefined;
  message?: string;
}> & (
  // A bundle is read with its verdicts.
  | Readonly<{ bundle?: null; verdictEvents?: readonly SignedEvent[] }>
  | Readonly<{ bundle: ReviewBundle; verdictEvents: readonly SignedEvent[] }>
);
/** The diff as loaded: idle, loading, its files and text, or why it failed. */
type DiffState = Readonly<{
  status: "idle" | "loading" | "ready" | "error";
  files: DiffFile[];
  raw?: string;
  head?: string;
  label?: string;
  message?: string;
  detail?: string | undefined;
}>;

export function createWorkspace(
  rt: ReviewRuntime,
  { Discussion, FileDiff, FilePicker }: DiffView & Pick<FileViews, "FilePicker">,
  { Decision, ReviewRequest, BundleDecision, ChangeStatusPanel, DevelopmentKeysNotice }: DecisionViews,
) {
  const { ctx, React, h, useVisualReviewDocument, VisualReviewTab, decisionIcon, pageSection } = rt;
  const { useCallback, useEffect, useRef, useState } = React;

  function Workspace({ root, session, scope, onBack, onOpenMember, servicePubkeys, developmentKeys, statusEvents, initialView = "changes", threadId = null, threadAction, backLabel = "All reviews", publishUnavailable = false }: WorkspaceProps) {
    const [snapshot, setSnapshot] = useState<WorkspaceSnapshot>({ status: "loading" });
    const generation = useRef(0);
    const [notice, setNotice] = useState("");
    const [split, setSplit] = useState(() => readStored(DIFF_LAYOUT_STORAGE) === "split");
    const workspaceRef = useRef<HTMLElement>(null);
    const [adapter, setAdapter] = useState("jj");
    const [directory, setDirectory] = useState(() => checkoutDirectory(readCheckouts()[String(tag(root, "a"))]));
    const [editingCheckout, setEditingCheckout] = useState(false);
    const [localSource, setLocalSource] = useState(false);
    const [diff, setDiff] = useState<DiffState>({ status: "idle", files: [] });
    const [diffIdentity, setDiffIdentity] = useState<DiffIdentity | null>(null);
    const [bundleIdentities, setBundleIdentities] = useState<DiffIdentities>({});
    const [filePath, setFilePath] = useState("");
    const diffGeneration = useRef(0);
    const diffAbort = useRef<AbortController | null>(null);

    const load = useCallback(async () => {
      const current = ++generation.current;
      setSnapshot((previous) => ({ ...previous, status: previous.model ? "refreshing" : "loading" }));
      try {
        const related = await readConfirmedReviews(session, [
          { kinds: [1], "#e": [root.id], limit: 500 },
          ...(root.tags.some((value) => value[0] === "h")
            ? [{ kinds: [9], "#e": [root.id], "#h": [tag(root, "h")], limit: 500 }] satisfies ScopedReviewFilter[]
            : []),
          ...reviewUpdateFilters([root.id], 100),
        ]);
        const model = reviewModel(root, related);
        let bundle: ReviewBundle | null = null;
        let members: Review[] = [];
        let verdicts: BundleVerdict[] = [];
        let allRelated = related;
        let verdictEvents: readonly SignedEvent[] = [];
        const bundleEvent = related.map(parseBundle).find((value) => value?.memberIds.includes(model.id));
        if (bundleEvent) {
          const extra = await readConfirmedReviews(session, [
            { ids: bundleEvent.memberIds, kinds: [1618], limit: bundleEvent.memberIds.length },
            ...reviewUpdateFilters(bundleEvent.memberIds, 100),
            { kinds: [1], "#e": bundleEvent.memberIds, limit: 500 },
            { kinds: [9], "#e": bundleEvent.memberIds, "#h": [model.channelId], limit: 500 },
            { kinds: [1], "#e": [bundleEvent.id], limit: 100 },
            { kinds: [9], "#e": [bundleEvent.id], "#h": [model.channelId], limit: 100 },
          ]);
          const memberEvents = [...new Map([...related, ...extra].map((event) => [event.id, event])).values()];
          const roots = new Map(extra.filter((event) => event.kind === 1618).map((event) => [event.id.toLowerCase(), event]));
          bundle = bundleEvent;
          members = bundle.memberIds.map((id) => {
            const memberRoot = roots.get(id);
            if (!memberRoot) throw new Error(`Bundle member ${id.slice(0, 8)} is unavailable.`);
            return reviewModel(memberRoot, memberEvents);
          });
          verdicts = newestBundleVerdicts(extra, bundle, members);
          allRelated = memberEvents;
          verdictEvents = extra;
        }
        if (generation.current !== current) return;
        setSnapshot({ status: "ready", model, bundle, members, verdicts,
          related: allRelated, verdictEvents, viewer: session.viewer });
      } catch (error) {
        if (generation.current === current) {
          setSnapshot((previous) => ({ ...previous, status: "error", message: errorText(error) }));
        }
      }
    }, [root, session]);
    useEffect(() => { void load(); }, [load]);

    const members = React.useMemo(() => (snapshot.members ?? []).map((member) =>
      reviewModel(member.root, snapshot.related ?? [], bundleIdentities[member.id] ?? null)
    ), [snapshot.members, snapshot.related, bundleIdentities]);
    const model = React.useMemo(() => {
      if (!snapshot.model) return null;
      const selected = members.find((member) => member.id === snapshot.model?.id);
      return { ...(selected ?? reviewModel(root, snapshot.related ?? [], diffIdentity)), viewer: session.viewer };
    }, [snapshot.model, snapshot.related, members, root, diffIdentity, session.viewer]);
    useEffect(() => {
      ++diffGeneration.current;
      diffAbort.current?.abort();
      setEditingCheckout(false);
      setDiff({ status: "idle", files: [] });
      setDiffIdentity(null);
      setBundleIdentities({});
      setFilePath("");
      setNotice("");
    }, [root.id, model?.commit]);
    // A review that names a hosted repository shows its diff without being asked.
    const hasHosted = (model?.cloneUrls.length ?? 0) > 0;
    const useHosted = hasHosted && !localSource;
    useEffect(() => {
      if (useHosted) void readDiff();
      // Choosing the local checkout drops a hosted load still under way.
      return () => {
        ++diffGeneration.current;
        diffAbort.current?.abort();
        setDiff((previous) => (previous.status === "loading" ? { status: "idle", files: [] } : previous));
      };
    }, [root.id, model?.commit, model?.mergeBase, useHosted]);

    async function publish(input: EventInput, verification?: Verification): Promise<string | null> {
      // Controls that publish are drawn only with a review, so there is always one here.
      if (!model) return null;
      setNotice("");
      try {
        if (publishUnavailable) throw new Error("The linked review thread is unavailable. Check the thread before posting.");
        // A session that cannot write (no outbox) is a relay that does not accept review messages.
        if (!session.outbox?.supports(9)) throw new Error("This relay does not accept stock Buzz review messages.");
        if (threadId) {
          const current = await resolveReviewThread(session, root, servicePubkeys);
          if (ctx.relay.snapshot().session !== session) throw new Error("This review session changed. Reopen it before posting.");
          if (current.anchor?.id !== threadId) throw new Error("This thread no longer matches the selected review. Reopen it from Reviews.");
          if (current.model.commit !== model.commit) throw new Error("The review head changed. Refresh the review before posting.");
          input = { ...input, tags: [...input.tags.filter((entry) => entry[0] !== "e" || !["root", "reply"].includes(entry[3])),
            ["e", threadId, "", "root"], ["e", threadId, "", "reply"]] };
        } else await verifyReviewConversation(session, verification ?? model);
        const id = await session.outbox.send(input);
        setNotice(`Signed event ${id.slice(0, 12)} queued. Refresh does not prove relay acceptance.`);
        await load();
        return id;
      } catch (error) {
        setNotice("");
        setSnapshot((previous) => ({ ...previous, status: "error", message: errorText(error) }));
        return null;
      }
    }

    async function readDiff() {
      if (!model) return;
      const current = ++diffGeneration.current;
      diffAbort.current?.abort();
      const controller = new AbortController();
      diffAbort.current = controller;
      setDiff({ status: "loading", files: [] });
      setDiffIdentity(null);
      try {
        const loaded = await loadReviewDiff(ctx.host, model, { hosted: useHosted, adapter, directory, signal: controller.signal });
        const content = loaded.diff;
        const files = parseDiff(content);
        const identity = await computeDiffIdentity(ctx.host, content, controller.signal);
        if (diffGeneration.current !== current) return;
        setDiffIdentity(identity);
        setBundleIdentities((previous) => ({ ...previous, [model.id]: identity }));
        if (!useHosted) writeCheckout(model.repoAddress, directory);
        setDiff({ status: "ready", files, raw: content, head: model.commit, label: loaded.label });
        setEditingCheckout(false);
        setFilePath((currentPath) => files.some((file) => file.path === currentPath) ? currentPath : files[0]?.path ?? "");
      } catch (error) {
        if (diffGeneration.current === current) setDiff({ status: "error", message: errorText(error), detail: errorDetail(error), files: [] });
      } finally {
        if (diffAbort.current === controller) diffAbort.current = null;
      }
    }
    useEffect(() => () => diffAbort.current?.abort(), []);
    const [searchQuery, setSearchQuery] = useState("");
    const [searchIndex, setSearchIndex] = useState(0);
    const [viewedDigest, setViewedDigest] = useState("");
    const [viewed, setViewed] = useState<ReadonlySet<string>>(new Set());
    const viewedScope = `${scope ?? session.scope ?? session.viewer}:${model?.repoAddress ?? ""}:${root.id}:${model?.commit ?? ""}`;
    useEffect(() => {
      let live = true;
      setViewed(new Set());
      setViewedDigest("");
      if (!diff.raw) return;
      sha256(diff.raw).then((digest) => {
        if (!live) return;
        setViewedDigest(digest);
        setViewed(viewedFiles(localStorage, viewedScope, digest));
      }).catch(() => {});
      return () => { live = false; };
    }, [diff.raw, viewedScope]);
    const search = React.useMemo(
      () => searchDiff(diff.files, searchQuery, split, 200, true),
      [diff.files, searchQuery, split],
    );
    useEffect(() => setSearchIndex(0), [searchQuery, diff.raw]);
    function chooseLayout(next: boolean) {
      if (next === split) return;
      const current = search.matches[searchIndex];
      if (current) {
        const alternate = searchDiff(diff.files, searchQuery, next, 200, true);
        const same = alternate.matches.findIndex((item) => item.filePath === current.filePath && item.rows.some((row) => current.rows.includes(row)));
        setSearchIndex(Math.max(0, same));
      }
      setSplit(next);
      writeStored(DIFF_LAYOUT_STORAGE, next ? "split" : "unified"); // Optional layout preference.
    }
    useEffect(() => {
      if (!search.matches.length) return;
      const index = Math.min(searchIndex, search.matches.length - 1);
      setFilePath(search.matches[index].filePath);
    }, [search, searchIndex]);
    useEffect(() => {
      const active = workspaceRef.current?.querySelector("[data-review-search-active='true']");
      const visibleMatch = active?.querySelector("mark") ?? active;
      visibleMatch?.scrollIntoView?.({ block: "center", inline: "nearest" });
    }, [filePath, searchIndex, searchQuery, split]);
    // the latest trusted visual review run and per-frame decisions.
    const [view, setView] = useState(initialView);
    const lineDrafts = React.useMemo((): LineDrafts => new Map(), [session, scope, model?.id, model?.commit, viewedDigest]);
    const frameDrafts = React.useMemo((): VisualDrafts => new Map(), [session, scope, model?.id, model?.commit]);
    const [jump, setJump] = useState<string | null>(null);
    useEffect(() => {
      const page = workspaceRef.current;
      const nav = page?.querySelector<HTMLElement>(".el-review-overview");
      // The overview is inside the page, so a page is there whenever the overview is.
      if (!page || !nav || typeof ResizeObserver !== "function") return undefined;
      const measure = () => page.style.setProperty("--el-review-overview-height", nav.offsetHeight + "px");
      measure();
      const observer = new ResizeObserver(measure);
      observer.observe(nav);
      return () => observer.disconnect();
    }, [model?.id]);
    useEffect(() => {
      if (!jump) return;
      const target = workspaceRef.current?.querySelector<HTMLElement>(jump);
      if (target) { target.focus({ preventScroll: true }); target.scrollIntoView?.({ block: "center" }); }
      setJump(null);
    }, [jump, view]);
    const visualIdentity = diff.status === "ready" && diff.head === model?.commit ? diffIdentity : null;
    const visualMessages = React.useMemo(() => model ? VisualReview.visualReviewMessages(snapshot.related ?? [], model,
      VisualReview.visualReviewSigners(model, servicePubkeys)) : [], [snapshot.related, model, servicePubkeys]);
    const visualSelection = React.useMemo(() => model ? VisualReview.selectVisualReview(visualMessages, model.commit) : null,
      [visualMessages, model?.commit]);
    const visualLoaded = useVisualReviewDocument(session, visualSelection);
    const visual = React.useMemo(() => VisualReview.visualReviewState(visualSelection, visualLoaded, visualIdentity),
      [visualSelection, visualLoaded, visualIdentity]);
    const visualShots = visual.status === "ready" ? visual.shots : [];
    const submissions = React.useMemo(() => {
      // Feedback names its review's channel, so a review without one has none (no `h` tag matches a missing channel).
      if (!model || !inChannel(model) || visual.status !== "ready" || visual.freshness !== "current") return [];
      const context = { review: model, run: visual.message, document: visual.document, actors: reviewActors(model), threadId };
      const latest = new Map<string, FeedbackSubmission>();
      for (const event of snapshot.related ?? []) {
        const row = VisualReview.parseVisualFeedbackEvent(event, context);
        if (!row) continue;
        const previous = latest.get(row.signer);
        if (!previous || row.createdAt > previous.createdAt || (row.createdAt === previous.createdAt && row.id > previous.id)) latest.set(row.signer, row);
      }
      return [...latest.values()].sort((a, b) => b.createdAt - a.createdAt || b.id.localeCompare(a.id));
    }, [model, visual, snapshot.related, threadId]);

    async function saveVisualFeedback(action: FeedbackAction, value: VisualFeedback) {
      // A capture is shown only for a review (no review, no capture: status "none").
      if (!model || visual.status !== "ready" || visual.freshness !== "current" || visual.document.skippedShots) throw new Error("Open the complete current capture to save feedback.");
      const confirmed = await readReviewById(session, model.channelId, model.id);
      const history = await readFeedMemberHistory((filters) => readConfirmedReviews(session, filters), [model.id], [model.channelId]);
      if (!history) throw new Error("The complete review history is unavailable. Refresh before saving feedback.");
      const current = reviewModel(confirmed, history);
      const messages = VisualReview.visualReviewMessages(history, current, VisualReview.visualReviewSigners(current, servicePubkeys));
      const selection = VisualReview.selectVisualReview(messages, current.commit);
      if (!selection?.atHead || selection.message.id !== visual.message.id || ctx.relay.snapshot().session !== session) {
        throw new Error("This capture or review session changed. Refresh before saving feedback.");
      }
      // readReviewById returned the root only from this review's channel, so the review has that channel.
      if (!inChannel(current)) throw new Error("This review does not belong to the selected channel.");
      const context = { review: current, run: selection.message, document: visual.document, actors: reviewActors(current) };
      const input = VisualReview.visualFeedbackInput(context, session.viewer, action, value);
      if (!threadId) {
        const link = await resolveReviewThread(session, confirmed, servicePubkeys);
        const parent = link.anchor?.id ?? current.conversationId;
        if (!parent) throw new Error("Open the review conversation before submitting feedback.");
        input.tags.push(["e", parent, "", "root"], ["e", parent, "", "reply"]);
      }
      return publish(input, current);
    }
    const visualRollup = VisualReview.frameRollup(visualShots, model?.frameDecisions, session.viewer);
    const showVisual = view === "visual" && visualMessages.length > 0;

    if (snapshot.status === "loading") return pageSection(h("p", { role: "status", className: "el-review-status" }, "Loading review…"));
    if (!model) return pageSection(h("button", { type: "button", className: "el-review-back", onClick: onBack }, decisionIcon("M10 3L5 8l5 5M5 8h9"), backLabel), h("p", { role: "alert", className: "el-review-status" }, snapshot.message), h("button", { type: "button", "data-el-button": "outline", style: styles.button, onClick: load }, "Try again"));
    const file = diff.files.find((candidate) => candidate.path === filePath);
    const loadedForHead = diff.status === "ready" && diff.head === model.commit;
    const status = statusForReview(statusEvents, model, servicePubkeys);
    const match = search.matches[Math.min(searchIndex, search.matches.length - 1)];
    const matchedLine = match?.rows[0];
    const matchLocation = !matchedLine ? "" : matchedLine.type === "hunk" ? "hunk heading" :
      matchedLine.type === "old" ? `base line ${matchedLine.oldLine}` : `head line ${matchedLine.newLine}`;
    const shownFrames = new Set(visualShots.map((shot) => VisualReview.frameKey(shot.frame)));
    const otherThreads = model.threads.filter((thread) => thread.root.commit !== model.commit || !thread.root.anchor ||
      (thread.root.anchor.frame && !shownFrames.has(VisualReview.frameKey(thread.root.anchor.frame))));
    const freshFrames = visual.status === "ready" && visual.freshness !== "stale";
    const rejectedShots = freshFrames ? visualShots.map((shot, index) => ({ shot, index }))
      .filter(({ shot }) => visualRollup.byFrame.get(VisualReview.frameKey(shot.frame))?.state === "rejected") : [];
    const ciLabel = !servicePubkeys.size ? "CI unavailable" : !status ? "No CI reported" : status.stale ? "CI for earlier head" : `CI ${status.ci.state}`;
    const latestVerdict = snapshot.bundle ? newestBundleVerdicts(snapshot.verdictEvents, snapshot.bundle, members, bundleIdentities)[0] : null;
    const jumpButton = (label: string, selector: string, visualView?: boolean) => h("button", { type: "button", "data-el-button": "link", onClick: () => {
      if (visualView) setView("visual");
      if (selector === "[data-review-checks]") { const checks = workspaceRef.current?.querySelector<HTMLDetailsElement>(selector); if (checks) checks.open = true; }
      setJump(selector);
    } }, label);
    return h(
      "section",
      { ref: workspaceRef, className: "el-review-workspace", "data-el-review": "", style: styles.page, "aria-label": `Review ${model.title}` },
      h("div", { style: styles.row },
        h(rt.ReviewButton, { variant: "ghost", size: "sm", onClick: onBack }, decisionIcon("M10 3L5 8l5 5M5 8h9"), backLabel), threadAction),
      h("header", { "data-el-page-header": "" }, h("div", null,
        h("h1", { "data-el-page-title": "" }, model.title),
        h("p", { "data-el-page-description": "" }, `${model.branchName || model.repoAddress} · ${model.approvals.length} approval${model.approvals.length === 1 ? "" : "s"}`))),
      h("nav", { className: "el-review-overview", "aria-label": "Current revision and decisions" },
        h("strong", { title: model.commit }, loadedForHead && useHosted ? diff.label : `Head ${model.commit.slice(0, 12)}`),
        loadedForHead && h(rt.ReviewButton, { variant: "ghost", size: "sm", onClick: () => setEditingCheckout(!editingCheckout) },
          decisionIcon("M2 5h12M2 11h12M5 3v4M11 9v4"), editingCheckout ? "Hide source settings" : "Change source"),
        model.changeRequests.length ? jumpButton(`${model.changeRequests.length} change request${model.changeRequests.length === 1 ? "" : "s"}`, "[data-change-requests]") : null,
        servicePubkeys.size > 0 && jumpButton(ciLabel, "[data-review-checks]"),
        freshFrames && visualRollup.frames > 0 ? jumpButton(`${visualRollup.rejected ? visualRollup.rejected + " rejected" : visualRollup.pending + " pending"} of ${visualRollup.frames} frames`,
          rejectedShots.length ? `[aria-labelledby="el-visual-shot-${rejectedShots[0].index}"]` : ".el-visual", true) : null,
        snapshot.bundle ? jumpButton(`Bundle · ${members.length} revisions`, "[data-review-bundle]") : null,
        isActor(reviewActors(model), session.viewer) ? jumpButton("Review this head", "[data-head-decision]") : null),
      rejectedShots.length > 1 && h("details", null, h("summary", null, "Rejected frames"),
        rejectedShots.map(({ shot, index }) => h("div", { key: VisualReview.frameKey(shot.frame) },
          jumpButton(VisualReview.frameTitle(shot.frame), `[aria-labelledby="el-visual-shot-${index}"]`, true)))),
      visualMessages.length ? h("div", { role: "group", "aria-label": "Review view", "data-segments": "" },
        h("button", { type: "button", "data-el-button": "outline", style: styles.button, "aria-pressed": !showVisual, onClick: () => setView("changes") }, "Changes"),
        h("button", { type: "button", "data-el-button": "outline", style: styles.button, "aria-pressed": showVisual, onClick: () => setView("visual") }, "Visual")) : null,

      developmentKeys ? h(DevelopmentKeysNotice) : null,
      h("details", { "data-review-checks": "", tabIndex: -1 }, h("summary", null, "Checks and merge"),
        h(ChangeStatusPanel, { status, model, publish, configured: servicePubkeys.size > 0 })),
      snapshot.bundle ? h(
        "section",
        { "aria-label": "JJ review bundle", "data-review-bundle": "", tabIndex: -1, style: { border: "1px solid var(--border)", padding: "0.65rem", borderRadius: "0" } },
        h("strong", null, snapshot.bundle.title),
        h("div", { style: styles.row }, members.map((member, index) => h("button", { key: member.id, type: "button", "data-el-button": "outline", style: styles.button, "aria-pressed": member.id === model.id, onClick: () => onOpenMember(member.root) }, `${index + 1}. ${member.title} · ${member.commit.slice(0, 8)}`))),
        latestVerdict ? h("p", { role: "status" }, `${latestVerdict.decision === "bundle-approval" ? "Bundle approved" : "Bundle changes requested"} · ${latestVerdict.current ? "current heads" : "historical heads"}${latestVerdict.trusted ? "" : " · untrusted signer"}`) : h("p", { style: styles.meta }, "No bundle verdict covers these members."),
        h(BundleDecision, { bundle: snapshot.bundle, members, model, publish, currentIdentity: diffIdentity,
          adapter, directory, localSource, onIdentities: setBundleIdentities }),
      ) : null,
      notice ? h("p", { role: "status" }, notice) : null,
      snapshot.status === "error" ? h("p", { role: "alert" }, snapshot.message) : null,
      showVisual ? h(VisualReviewTab, {
        state: visual, rollup: visualRollup, submissions, onFeedback: saveVisualFeedback, viewer: session.viewer, drafts: frameDrafts, media: (url) => session.media?.(url) ?? null,
        canDecide: isActor(reviewActors(model), session.viewer),
        decideHint: "Only a requested reviewer or the repository owner can accept or reject frames.",
        threadsFor: (frame) => model.threads.filter((thread) => thread.root.commit === model.commit && sameAnchor(thread.root.anchor, { frame })),
        renderThread: (thread) => h(Discussion, { key: thread.root.id, thread, model, publish }),
        onDecide: (frame, frameDecision, note) => publish(reviewEventInput(model, model.viewer, { anchor: { frame }, frameDecision, content: note, diffIdentity: visualIdentity })),
        onAsk: (frame, content) => publish(reviewEventInput(model, model.viewer, { anchor: { frame }, content })),
        buttonStyle: styles.button, inputStyle: { ...styles.input, resize: "vertical" },
      }) : h(React.Fragment, null,
      loadedForHead && !useHosted && h("span", { style: styles.meta }, diff.label),
      hasHosted && (!loadedForHead || editingCheckout) && h("div", { style: { ...styles.row, margin: "20px 0 8px" } },
        h("div", { role: "group", "aria-label": "Read the diff from", "data-segments": "" },
          ([[false, "Artifacts"], [true, "Local checkout"]] satisfies [boolean, string][]).map(([value, label]) => h("button", { key: label, type: "button", "data-el-button": "outline", style: styles.button, "aria-pressed": localSource === value, onClick: () => setLocalSource(value) }, label))),
        useHosted && h(rt.ReviewButton, { size: "sm", variant: "subtle", loading: diff.status === "loading", disabled: diff.status === "loading", onClick: () => void readDiff() }, decisionIcon("M8 2v8M4 6l4 4 4-4M2 11v3h12v-3"), diff.status === "loading" ? "Loading…" : "Load diff"),
      ),
      !useHosted && (!loadedForHead || editingCheckout) && h(
        "form",
        { className: "el-review-toolbar", style: { ...styles.row, margin: "20px 0 8px" }, onSubmit: (event) => { event.preventDefault(); void readDiff(); } },
        h("input", { "aria-label": "Local checkout path", value: directory, onInput: (event: ChangeEvent<HTMLInputElement>) => setDirectory(event.target.value), placeholder: "/path/to/checkout", required: true, style: { ...styles.input, flex: "1 1 18rem" } }),
        h("div", { role: "group", "aria-label": "Diff source", "data-segments": "" },
          ["jj", "git"].map((value) => h("button", { key: value, type: "button", "data-el-button": "outline", style: styles.button, "aria-pressed": adapter === value, onClick: () => setAdapter(value) }, value === "jj" ? "JJ" : "Git"))),
        h("button", { type: "submit", disabled: diff.status === "loading", "data-el-button": "outline", style: styles.button }, diff.status === "loading" ? "Loading…" : "Load diff"),
      ),
      (!loadedForHead || editingCheckout) && h("p", { style: styles.meta }, useHosted
        ? "Read directly from Artifacts. No local checkout required."
        : "Load a read-only diff from a local checkout containing this review’s commits."),
      diff.status === "error" && h("div", null, h("p", { role: "alert" }, diff.message), diff.detail &&
        h("details", null, h("summary", null, useHosted ? "Show diagnostic" : "Show checkout diagnostic"), h("pre", { className: "el-review-diagnostic" }, diff.detail))),
      diff.files.length ? h(
        React.Fragment,
        null,
        h("div", { className: "el-review-reading-tools" },
          h("div", { style: styles.row },
            h(FilePicker, { files: diff.files, value: filePath, viewed, onChange: (path) => {
              if (path !== filePath) setSearchQuery("");
              setFilePath(path);
            } }),
            file && h(rt.ReviewButton, { variant: "subtle", size: "sm",
              disabled: !viewedDigest || viewed.has(file.path),
              onClick: () => setViewed(markFileViewed(localStorage, viewedScope, viewedDigest, file.path)) },
              decisionIcon(viewed.has(file.path) ? "M2 8l4 4 8-8" : "M2 2h12v12H2z"), viewed.has(file.path) ? "Viewed" : "Mark file viewed"),
            h("span", { role: "status", style: styles.meta }, `${diff.files.filter((candidate) => viewed.has(candidate.path)).length} of ${diff.files.length} files viewed`)),
          h("div", { style: styles.row },
            h("div", { role: "group", "aria-label": "Diff layout", "data-segments": "" },
              h("button", { type: "button", "data-el-button": "outline", style: styles.button, "aria-pressed": !split, onClick: () => chooseLayout(false) }, decisionIcon("M2 2h12v12H2zM2 8h12"), "Unified"),
              h("button", { type: "button", "data-el-button": "outline", style: styles.button, "aria-pressed": split, onClick: () => chooseLayout(true) }, decisionIcon("M2 2h12v12H2zM8 2v12"), "Split")),
            h("div", { role: "search", className: "el-review-diff-search" },
              h("input", { type: "search", "aria-label": "Search diff", placeholder: "Search all changed files…",
                onKeyDown: (event: React.KeyboardEvent) => {
                  const count = search.matches.length;
                  if (event.key === "Enter" && count > 1) {
                    event.preventDefault();
                    setSearchIndex(i => (i + (event.shiftKey ? -1 : 1) + count) % count);
                  }
                }, value: searchQuery, onInput: (event: ChangeEvent<HTMLInputElement>) => setSearchQuery(event.target.value), style: styles.input }),
              searchQuery && h("span", { role: "status", style: styles.meta }, match
                ? `${Math.min(searchIndex + 1, search.matches.length)} of ${search.matches.length} matches · ${matchLocation}${search.truncated ? " · first 200 shown" : ""}` : "No diff matches."),
              search.matches.length > 1 && [-1, 1].map(step => {
                const label = step < 0 ? "Previous match" : "Next match";
                return h(rt.ReviewButton, { key: step, size: "sm", variant: "ghost", title: label, "aria-label": label,
                  onClick: () => setSearchIndex(i => (i + step + search.matches.length) % search.matches.length) },
                  decisionIcon(step < 0 ? "M3 10l5-5 5 5" : "M3 6l5 5 5-5"));
              })))),
        file && h(FileDiff, { drafts: lineDrafts, key: JSON.stringify([file.path, split, model.commit, viewedDigest]), file, model, publish, split, query: searchQuery,
          highlightSourceIndex: match?.filePath === file.path ? match.sourceIndex : null }),
      ) : null,
      diff.status === "ready" && !diff.files.length ? h("pre", { style: { whiteSpace: "pre-wrap" } }, diff.raw || "No file changes.") : null,
      ),
      model.changeRequests.length ? h("section", { "data-change-requests": "", tabIndex: -1, "aria-label": "Changes requested on this head" },
        h("h2", { "data-el-section-title": "" }, "Changes requested on this head"),
        model.changeRequests.map((entry) => h("p", { key: entry.id, className: "el-review-prose" }, entry.content))) : null,
      h(ReviewRequest, { model, publish }),
      h(Decision, { key: model.commit, model, publish, diffIdentity: loadedForHead ? diffIdentity : null,
        diffLoaded: loadedForHead, status, configured: servicePubkeys.size > 0,
        frameNotice: visual.status === "ready" && visual.freshness !== "stale" ? VisualReview.frameRejectionNotice(visualRollup) : null }),
      otherThreads.length ? h("section", null, h("h2", { style: { fontSize: "1rem" } }, "General and earlier discussions"), otherThreads.map((thread) => h(Discussion, { key: thread.root.id, thread, model, publish }))) : null,
    );
  }
  return { Workspace };
}
export type WorkspaceViews = ReturnType<typeof createWorkspace>;

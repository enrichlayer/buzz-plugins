// The Reviews page: a channel's reviews, requested from you or authored by you, and the review opened from them.
import type { ChangeEvent } from "react";
import { changeRoute, type ChangeRoute } from "./change-record";
import type { ChangeViews } from "./change-views";
import type { ChannelTools } from "./channel-tools";
import { HEX64 } from "./constants";
import type { DecisionViews } from "./decisions";
import { isConnectRoute, type GitLabConnectionViews } from "./gitlab-connection";
import { ReviewUnavailable, type ReviewCursor, type ReviewRoute, discoverReviewPage, readReviewById, reviewRoute } from "./discovery";
import { tags } from "./events";
import { conversation, type ReviewChannel } from "./host";
import { reviewModel } from "./model";
import type { RelayHooks } from "./relay-hooks";
import type { ReviewRuntime } from "./runtime";
import { CHANGE_STATUS_TYPE, statusForReview, type ReviewStatus } from "./service-keys";
import { errorText } from "./standard/errors";
import { isPlainObject } from "./standard/json";
import { readStoredJson, writeStored } from "./standard/storage";
import { styles } from "./styles";
import type { ThreadViews } from "./thread";
import type { Review, RelaySession, SignedEvent } from "./types";
import type { WorkspaceViews } from "./workspace";

/** What this module draws with from the other modules. */
type ReviewsPageParts = Pick<
  WorkspaceViews & ThreadViews & ChannelTools & DecisionViews & RelayHooks,
  "Workspace" | "ReviewThreadEntry" | "ReviewOpenForm" | "ChannelLinks" | "DevelopmentKeysNotice" | "useArtifactEvents" | "useServiceKeys"
> & Pick<GitLabConnectionViews, "GitLabSection"> & ChangeViews;

export function createReviewsPage(
  rt: ReviewRuntime,
  { Workspace, ReviewThreadEntry, ReviewOpenForm, ChannelLinks, DevelopmentKeysNotice, useArtifactEvents, useServiceKeys, GitLabSection, ChangeReviews, ChangeLinkForm }: ReviewsPageParts,
) {
  const { ctx, React, h, ChoiceList, useReviewStyles, useConnection, pageSection } = rt;
  const { useEffect, useRef, useState, useSyncExternalStore } = React;

  /** The page's props as it reads them: the route of the target it was opened for (a page target has one). */
  type ReviewPageProps = Readonly<{ navigation?: Readonly<{ target?: Readonly<{ version: 1; route?: Readonly<{ params: unknown }> }> }> | undefined }>;
  function ReviewPage({ navigation }: ReviewPageProps) {
    const params = navigation?.target?.route?.params;
    const route = reviewRoute(params);
    // The review panel's Connect GitLab opens the page here: the GitLab section, scrolled to and focused.
    const connect = isConnectRoute(params);
    // A recorded change review (change-views.ts): the one the page was opened for, or where the person went from it.
    const [moved, setMoved] = useState<Readonly<{ to: ChangeRoute | null; from?: string | undefined }> | null>(null);
    const target = navigation?.target;
    useEffect(() => setMoved(null), [target]);
    const change = moved ? moved.to : changeRoute(params);
    const go = (to: ChangeRoute | null) => setMoved({ to, from: change?.change });
    useReviewStyles();
    const { connection, session } = useConnection();
    if (!session) return pageSection(h("h1", { "data-el-page-title": "" }, "Reviews"), h("p", { role: "status", className: "el-review-status" }, "Connect to a community to load reviews."),
      h(GitLabSection, { focus: connect }));
    if (change) return h(ChangeReviews, { route: change, viewer: session.viewer, go, from: moved?.from });
    const scope = connection.scope ?? session.scope;
    const storageKey = scope && session.viewer ? "enrichlayer.review.navigation.v1." + JSON.stringify([scope, session.viewer]) : null;
    return h(ReviewBrowser, { key: JSON.stringify([scope, session.viewer, connection.generation, route]), session, scope, storageKey, route, connect, openChange: go });
  }

  /** A review in the list: its root and model. */
  type ListedReview = Readonly<{ event: SignedEvent; model: Review }>;
  type ReviewQueueProps = Readonly<{
    reviews: readonly ListedReview[];
    viewer: string | undefined;
    statusEvents: readonly SignedEvent[];
    servicePubkeys: ReadonlySet<string>;
    openRoot(event: SignedEvent): void;
  }>;
  function ReviewQueue({ reviews, viewer, statusEvents, servicePubkeys, openRoot }: ReviewQueueProps) {
    const requested: (ListedReview & Readonly<{ status: ReviewStatus | null }>)[] = [], authored: typeof requested = [];
    let hasCi = false;
    for (const { event, model } of reviews) {
      const status = statusForReview(statusEvents, model, servicePubkeys);
      if (status) hasCi = true;
      const ownReview = model.author === viewer || model.changeAuthor === viewer;
      (ownReview ? authored : requested).push({ event, model, status });
    }
    return h("div", { className: "el-review-groups" },
      ([["Requested from you", requested], ["Authored by you", authored]] satisfies [string, typeof requested][]).map(([title, rows]) =>
        rows.length > 0 && h("section", { key: title, "aria-label": title },
          h("div", { className: "el-group-title" }, h("h2", { "data-el-section-title": "" }, title), h("span", null, rows.length)),
          rows.map(({ event, model, status }) => h("button", { key: event.id, type: "button",
            className: "el-review-list-item", "data-review-id": event.id, "data-has-ci": hasCi ? "" : undefined,
            onClick: () => openRoot(event) },
            h("span", { className: "el-row-title" }, model.cloneUrls.length ? "Artifacts · " : null, model.title),
            h("span", { className: "el-row-revision" },
              model.branchName && h("span", { title: `Branch ${model.branchName}` }, model.branchName),
              h("code", { title: `Head ${model.commit}` }, model.commit.slice(0, 12))),
            hasCi && h("span", { className: "el-row-ci", "data-ci-state": status?.ci.state ?? "none" },
              status ? `CI ${status.ci.state}${status.stale ? " (stale)" : ""}` : "No CI run"))))),
      !hasCi && h("p", { style: { ...styles.meta, margin: 0 } }, servicePubkeys.size
        ? "No CI run has been reported for these heads." : "CI reporting is not configured."));
  }

  /** A channel's reviews as listed: loading, the reviews found so far and where older ones start, or why it failed. */
  type BrowserListing = Readonly<{
    status: "loading" | "ready" | "error";
    reviews: readonly ListedReview[];
    skippedIds?: ReadonlySet<string>;
    skipped?: number;
    next?: ReviewCursor | null;
    crowded?: boolean | null;
    loadingOlder?: boolean;
    moreError?: string;
    message?: string;
  }>;
  type BrowserResult = BrowserListing & Readonly<{ channel: string }>;
  /** What a channel lookup found: the channel, that it is missing, or that the lookup failed, for one intent. */
  type ChannelLookup = Readonly<{ intent: object; found?: ReviewChannel | null; missing?: boolean; failed?: true }>;
  type ReviewBrowserProps = Readonly<{ session: RelaySession; scope: string; storageKey: string | null; route: ReviewRoute | null; connect: boolean; openChange(route: ChangeRoute | null): void }>;
  function ReviewBrowser({ session, scope, storageKey, route, connect, openChange }: ReviewBrowserProps) {
    const channels = useSyncExternalStore(session.channels.subscribeList, session.channels.list, session.channels.list);
    const [initial] = useState((): Readonly<{ channel: string; review: string }> => {
      if (route) return route;
      const saved = storageKey ? readStoredJson(storageKey) : undefined;
      if (isPlainObject(saved) && typeof saved.channel === "string" && saved.channel && saved.channel.length <= 128) {
        return { channel: saved.channel, review: typeof saved.review === "string" && HEX64.test(saved.review) ? saved.review : "" };
      }
      return { channel: "", review: "" };
    });
    function remember(channel: string, review = "") {
      if (!storageKey) return;
      writeStored(storageKey, JSON.stringify({ channel, review })); // Optional navigation history.
    }
    const [channelId, setChannelId] = useState(initial.channel);
    const [pending, setPending] = useState(initial.review);
    const [selected, setSelected] = useState<SignedEvent | null>(null);
    const [refresh, setRefresh] = useState(0);
    const [eventId, setEventId] = useState(initial.review);
    const [openError, setOpenError] = useState("");
    const [snapshot, setResult] = useState<BrowserResult | null>(null);
    const [olderRequest, setOlderRequest] = useState<Readonly<{ channel: string; refresh: number; cursor: ReviewCursor | null | undefined }> | null>(null);
    const listed = channels.channels.some((entry) => entry.id === channelId && !entry.cached);
    const listReady = channels.status === "ready" || (channels.status == null && channels.channels.length > 0);
    const [lookup, setLookup] = useState<ChannelLookup | null>(null);
    const lookupIntent = React.useMemo(() => ({}), [session, channelId, listed, listReady, refresh]);
    const canResolve = typeof session.channels.resolve === "function";
    useEffect(() => {
      if (!listReady || !channelId || listed || !canResolve) return;
      const controller = new AbortController();
      async function resolve() {
        try {
          // The lookup runs only where the session resolves channels (canResolve).
          await session.channels.resolve?.([channelId], { signal: controller.signal, priority: "foreground" });
          if (controller.signal.aborted) return;
          const current = session.channels.list();
          const found = session.channels.get ? session.channels.get(channelId) : current.channels.find((entry) => entry.id === channelId);
          const missing = !found && (typeof session.channels.get === "function" || (current.status === "ready" && current.coverage !== "partial"));
          setLookup({ intent: lookupIntent, found: found?.cached ? null : found, missing });
        } catch {
          if (!controller.signal.aborted) setLookup({ intent: lookupIntent, failed: true });
        }
      }
      void resolve();
      return () => controller.abort();
    }, [lookupIntent, canResolve]);
    const checked = lookup?.intent === lookupIntent ? lookup : null;
    // Exact resolution can authorize a readable channel that never appears in the roster.
    const exact = checked?.found && (session.channels.get ? session.channels.get(channelId) : checked.found);
    const resolvedChannel = exact?.cached ? null : exact;
    const lostResolution = Boolean(checked?.found && !resolvedChannel);
    useEffect(() => { if (lostResolution) setRefresh((value) => value + 1); }, [lostResolution]);
    const availableChannels = resolvedChannel && !listed ? [...channels.channels.filter((entry) => entry.id !== channelId), resolvedChannel] : channels.channels;
    const authorized = listed || Boolean(resolvedChannel);
    const absentFromRoster = !channels.channels.some((entry) => entry.id === channelId);
    const missing = listReady && channelId && !authorized && (checked?.missing || (!canResolve && absentFromRoster && channels.coverage !== "partial"));
    const joined = channels.channels.filter((entry: ReviewChannel) => !entry.cached && entry.viewerMembership?.joined !== false);
    const reviewChannels = joined.filter((entry) => /^#?reviews?$/i.test(entry.name?.trim() ?? ""));
    const defaultChannel = reviewChannels.length === 1 ? reviewChannels[0] : joined[0];
    const channel = authorized ? channelId : listReady && (!channelId || missing) ? defaultChannel?.id ?? "" : "";
    const result: BrowserListing = snapshot?.channel === channel ? snapshot : { status: "loading", reviews: [] };
    const channelName = availableChannels.find((entry) => entry.id === channel)?.name ?? channel;
    const listRef = useRef<HTMLElement>(null);
    /** The channel picker, whichever control draws it. */
    const channelPicker = () => listRef.current?.querySelector<HTMLElement>("[data-el-page-actions] :is(select, [role=combobox])");
    const returnRow = useRef<Readonly<{ id: string; channel: string; top: number }> | null>(null);
    const returning = useRef(false);
    const opening = Boolean(pending);
    function selectChannel(id: string) {
      setOlderRequest(null);
      setChannelId(id);
      setPending("");
      setSelected(null);
      setEventId("");
      returnRow.current = null;
      remember(id);
    }
    function openRoot(event: SignedEvent) {
      const destination = tags(event, "h");
      const destinationId = destination.length === 1 ? destination[0][1] : null;
      // No channel has a null id, so a review without one channel is never in an available channel.
      if (destinationId === null || !availableChannels.some((entry) => entry.id === destinationId)) {
        setSelected(null);
        setPending("");
        setOpenError("This review has no available channel.");
        return;
      }
      if (!selected) returnRow.current = { id: event.id, channel, top: listRef.current?.scrollTop ?? 0 };
      setSelected(event);
      setChannelId(destinationId);
      setOpenError("");
      setPending("");
      remember(destinationId, event.id);
    }
    function backToList() {
      returning.current = true;
      const previous = returnRow.current?.channel;
      // No channel has an undefined id, so without a remembered row this goes back to the current channel.
      const destination = previous !== undefined && availableChannels.some((entry) => entry.id === previous) ? previous : channel;
      setSelected(null);
      setChannelId(destination);
      remember(destination);
    }
    React.useLayoutEffect(() => {
      if (selected || !returning.current || result.status === "loading") return;
      returning.current = false;
      const page = listRef.current;
      // The list is drawn (no review selected, not loading), so its section is mounted.
      if (!page) return;
      const saved = returnRow.current;
      const row = [...page.querySelectorAll<HTMLElement>("[data-review-id]")].find((node) => node.dataset.reviewId === saved?.id);
      if (saved) page.scrollTop = saved.top;
      (row ?? channelPicker())?.focus({ preventScroll: true });
      if (!row) channelPicker()?.scrollIntoView?.({ block: "nearest" });
    }, [selected, result]);
    useEffect(() => { session.channels.ensureList(); }, [session]);
    useEffect(() => {
      if (!listReady) return;
      if (missing) {
        selectChannel(channel);
        setOpenError("That review channel is no longer available. Choose an available channel.");
        return;
      }
      if (!channel || !pending) return;
      let live = true;
      readReviewById(session, channel, pending).then(
        (event) => { if (live) openRoot(event); },
        (error) => {
          if (!live) return;
          setPending("");
          setOpenError(errorText(error));
          if (error instanceof ReviewUnavailable) remember(channel);
        },
      );
      return () => { live = false; };
    }, [session, listReady, missing, channel, pending]);
    const older = olderRequest?.channel === channel && olderRequest.refresh === refresh ? olderRequest : null;
    useEffect(() => {
      if (!channel) return;
      let current = true;
      // Older reviews are asked for from a loaded list, so there is a previous list whenever `older` is set.
      setResult(previous => older && previous ? { ...previous, loadingOlder: true, moreError: "" } : { channel, status: "loading", reviews: [] });
      discoverReviewPage(session, channel, older?.cursor).then(
        (page) => {
          if (!current) return;
          setResult(previous => {
            const records = new Map((older && previous ? previous.reviews : []).map(row => [row.event.id, row]));
            const skipped = new Set(older && previous ? previous.skippedIds : []);
            for (const event of page.reviews) {
              try { records.set(event.id, { event, model: reviewModel(event, []) }); }
              catch { skipped.add(event.id); }
            }
            return { channel, status: "ready", reviews: [...records.values()], skippedIds: skipped, skipped: skipped.size,
              next: page.next, crowded: page.crowded || (older && previous?.crowded) };
          });
        },
        (error) => {
          if (!current) return;
          const message = errorText(error);
          setResult(previous => older && previous ? { ...previous, loadingOlder: false, moreError: message } :
            { channel, status: "error", message, reviews: [] });
        },
      );
      return () => { current = false; };
    }, [session, channel, refresh, older]);
    const trust = useServiceKeys(session);
    const statusEvents = useArtifactEvents(session, channel, CHANGE_STATUS_TYPE);
    if (selected && authorized) return h(conversation(ctx)?.ui?.Workspace || conversation(ctx)?.ui?.Thread ? ReviewThreadEntry : Workspace, { key: selected.id, root: selected, session, scope, onBack: backToList, onOpenMember: openRoot, servicePubkeys: trust.servicePubkeys, developmentKeys: trust.development, statusEvents,
      initialView: route?.review === selected.id ? route.view : "changes" });
    return h(
      "section",
      { ref: listRef, "data-el-review": "", style: styles.page, "aria-label": "Reviews" },
      h("header", { "data-el-page-header": "" },
        h("div", null, h("h1", { "data-el-page-title": "" }, "Reviews"),
          h("p", { "data-el-page-description": "" }, result.status === "ready" && channel
            ? `${channelName} · ${result.reviews.length} native ${result.reviews.length === 1 ? "review" : "reviews"}`
            : "Reviews you authored or were asked to review.")),
        h("div", { "data-el-page-actions": "" },
          h(ChoiceList, { label: "Review channel", value: channel, onValueChange: (next) => {
            setOpenError(""); selectChannel(next);
          }, style: styles.input, options: [...channel ? [] : [{ value: "", label: "Choose a channel", disabled: true }],
            ...availableChannels.map(({ id, name }) => ({ value: id, label: name }))] }),
          h("button", { type: "button", "data-el-button": "outline", style: styles.button,
            disabled: result.status === "loading", onClick: () => setRefresh((value) => value + 1) }, "Refresh reviews"))),
      trust.development ? h(DevelopmentKeysNotice) : null,
      h(GitLabSection, { focus: connect }),
      h("div", { className: "el-queue-tools" },
        channel && h(ReviewOpenForm, { key: channel, session, scope, channel, channelName }),
        h("details", { className: "el-review-open-form-wrap" }, h("summary", null, "Open by event ID"),
      h("form", { className: "el-review-open-form", style: { ...styles.row, alignItems: "end", marginBottom: "20px" }, onSubmit: (event) => {
        event.preventDefault();
        setOpenError("");
        setPending(eventId.trim().toLowerCase());
      } },
        h("label", { className: "el-review-field" }, "Open a review by event ID", h("input", { "aria-label": "Review event ID", placeholder: "Paste a review event ID", value: eventId, onChange: (event: ChangeEvent<HTMLInputElement>) => setEventId(event.target.value), style: styles.input })),
        h("button", { type: "submit", "data-el-button": "outline", style: styles.button, disabled: opening || !channel || !eventId.trim() }, opening ? "Opening…" : "Open review"))),
        h("details", { className: "el-review-open-form-wrap" }, h("summary", null, "Open a change record"), h(ChangeLinkForm, { go: openChange }))),
      openError ? h("p", { role: "alert" }, openError) : null,
      !channel && channelId && listReady ? h("div", null,
        h("p", { role: "status", className: "el-review-status" }, checked?.failed ? "Could not check access to the selected channel."
          : "Waiting for the selected channel to become available."),
        checked && canResolve ? h("button", { "data-el-button": "outline", type: "button", style: styles.button, onClick: () => setRefresh((value) => value + 1) }, "Retry channel lookup") : null)
        : !channel ? h("p", { role: "status", className: "el-review-status" }, listReady ? "Join a channel to discover its reviews."
          : ["error", "unavailable"].includes(channels.status) ? "Review channels are unavailable." : "Loading channels…") : null,
      channel && result.status === "loading" ? h("p", { role: "status", className: "el-review-status" }, "Loading reviews…") : null,
      result.status === "error" ? h("p", { role: "alert" }, result.message) : null,
      result.skipped ? h("p", { role: "alert" }, `${result.skipped} malformed review roots were skipped.`) : null,

      result.status === "ready" && !result.reviews.length && !/^#?reviews$/i.test(channelName) && h("div", { className: "el-review-notice" },
        h("p", { role: "status" }, result.next || result.crowded ? "No matching reviews in the history loaded so far." : "No Buzz reviews in this channel."),
        channels.channels.length > 1 && h("button", { "data-el-button": "outline", type: "button", style: styles.button, onClick: () => channelPicker()?.focus() }, "Choose another channel")),
      channel && /^#?reviews$/i.test(channelName) && h(ChannelLinks, { key: scope + channel, session, scope, channel, refresh }),
      result.reviews.length > 0 && h(ReviewQueue, { reviews: result.reviews, viewer: session.viewer,
        statusEvents, servicePubkeys: trust.servicePubkeys, openRoot }),
      result.crowded && h("p", { style: styles.meta }, "At least 500 reviews share a timestamp. Use the review event ID to open an omitted review."),
      result.moreError && h("p", { role: "alert" }, result.moreError),
      result.next && h("button", { "data-el-button": "outline", type: "button", style: styles.button, disabled: result.loadingOlder,
        onClick: () => setOlderRequest({ channel, refresh, cursor: result.next }) }, result.loadingOlder ? "Loading older reviews…" : "Load older reviews"),
    );
  }
  return { ReviewPage };
}

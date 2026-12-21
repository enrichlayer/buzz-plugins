// One issue in full, on the page or in a panel: its description and comments, properties and links, its journey
// through the workflow, planning and relationships, and the Buzz work that names it.
import type { RelaySnapshot } from "@buzz/author";
import type { ReactElement, ReactNode } from "react";
import type { Controls } from "./controls";
import { useKey } from "./credentials";
import type { IssueMessage, IssueReview } from "./issue-work";
import { readIssueWork } from "./issue-work";
import type { JourneyStage } from "./journey";
import { formatSpan, HISTORY_LIMIT, issueEvents, issueHandoffs, issueJourney } from "./journey";
import type { createKeyForm } from "./key-form";
import { linearQuery } from "./client";
import { QUERIES } from "./queries";
import { useLinear } from "./reads";
import { navigationScope, readySession, useRelayConnection } from "./relay";
import type { LinearRuntime } from "./runtime";
import type { HostTarget } from "./standard/host";
import { issueIdFromUrl } from "./standard/linear-links";
import { relayMinWidth, styles } from "./styles";
import type { IssueComment, IssueDetailData, IssueLink, PageInfo } from "./types";
import { errorText } from "./standard/errors";

/** What the Buzz work section found: the reviews and messages, and how far it searched. */
type WorkState = { status: "idle" | "loading" | "ready" | "error"; reviews: IssueReview[]; messages: IssueMessage[]; message?: string; channelsSearched?: number; truncated?: boolean };
/** The issue panel's comments after its first page. */
type CommentPages = { nodes: IssueComment[]; pageInfo: PageInfo | null; loading: boolean; error: string };

export function createIssueDetail(rt: LinearRuntime, { RefreshNote, Status, State, icon }: Controls, { KeyForm }: ReturnType<typeof createKeyForm>) {
  const { ctx, React, h } = rt;
  const { useEffect, useRef, useState } = React;

  // Render common Linear Markdown as React nodes: never inject HTML or load remote images.
  function RichText({ text }: { text: string }) {
    function inline(value: string) {
      return value.split(/(`[^`]+`|\*\*[^*]+\*\*|\*[^*\n]+\*|(?<!\w)_[^_\n]+_(?!\w)|~~[^~\n]+~~|\[[^\]]+\]\([^\s)]+\))/g).map((part, key) => {
        if (part.startsWith("`") && part.endsWith("`")) return h("code", { key }, part.slice(1, -1));
        if (part.startsWith("**") && part.endsWith("**")) return h("strong", { key }, part.slice(2, -2));
        if (/^(?:\*[^*\n]+\*|_[^_\n]+_)$/.test(part)) return h("em", { key }, part.slice(1, -1));
        if (/^~~[^~\n]+~~$/.test(part)) return h("del", { key }, part.slice(2, -2));
        const link = /^\[([^\]]+)\]\(([^\s)]+)\)$/.exec(part);
        if (link && /^https?:\/\//i.test(link[2])) return h("a", { key, href: link[2], target: "_blank", rel: "noopener noreferrer" }, link[1]);
        return part;
      });
    }
    const lines = String(text).replace(/\r\n?/g, "\n").split("\n");
    function tableCells(line: string) {
      const cells = [""];
      for (const token of line.trim().match(/\\.|`[^`]*`|[^\\`|]+|./g) ?? []) {
        if (token === "|") cells.push("");
        else cells[cells.length - 1] += token.replaceAll("\\|", "|");
      }
      if (cells.length < 2) return null;
      if (!cells[0]) cells.shift();
      if (!cells.at(-1)) cells.pop();
      return cells.map(cell => cell.trim());
    }
    function tableAt(i: number) {
      if (!lines[i].includes("|") || !lines[i + 1]?.includes("|")) return null;
      const divider = tableCells(lines[i + 1]);
      if (!divider?.length || !divider.every(cell => /^:?-+:?$/.test(cell))) return null;
      const header = tableCells(lines[i]);
      if (header?.length !== divider.length) return null;
      return { header, align: divider.map<"left" | "center" | "right" | undefined>(cell => cell.endsWith(":")
        ? cell.startsWith(":") ? "center" : "right"
        : cell.startsWith(":") ? "left" : undefined) };
    }
    const startsBlock = /^(?:#{1,6}\s|```|[-*+] |\d+\. |>|-{3,}\s*$|\*{3,}\s*$|_{3,}\s*$)/;
    const blocks: ReactElement[] = [];
    for (let i = 0; i < lines.length;) {
      const line = lines[i];
      if (!line.trim()) { i++; continue; }
      if (/^```/.test(line)) {
        const code = []; i++;
        while (i < lines.length && !/^```/.test(lines[i])) code.push(lines[i++]);
        if (i < lines.length) i++;
        blocks.push(h("pre", { key: blocks.length }, h("code", null, code.join("\n")))); continue;
      }
      const heading = /^(#{1,6})\s+(.+)$/.exec(line);
      if (heading) { blocks.push(h(`h${Math.min(heading[1].length + 1, 6)}`, { key: blocks.length }, inline(heading[2]))); i++; continue; }
      if (/^(?:-{3,}|\*{3,}|_{3,})\s*$/.test(line)) {
        blocks.push(h("hr", { key: blocks.length })); i++; continue;
      }
      if (line.startsWith(">")) {
        const quote = [];
        while (lines[i]?.startsWith(">")) quote.push(lines[i++].replace(/^> ?/, ""));
        blocks.push(h("blockquote", { key: blocks.length }, inline(quote.join("\n")))); continue;
      }
      const table = tableAt(i);
      if (table) {
        const row = (cells: string[], tag: "th" | "td", key: number) => h("tr", { key }, cells.map((cell, column) =>
          h(tag, { key: column, scope: tag === "th" ? "col" : undefined,
            style: { textAlign: table.align[column] } }, inline(cell))));
        const rows = [];
        i += 2;
        while (i < lines.length && !startsBlock.test(lines[i])) {
          const cells = tableCells(lines[i]);
          if (!cells || cells.length > table.header.length) break;
          while (cells.length < table.header.length) cells.push("");
          rows.push(row(cells, "td", rows.length)); i++;
        }
        blocks.push(h("div", { key: blocks.length, className: "el-table-scroll", tabIndex: 0 },
          h("table", null, h("thead", null, row(table.header, "th", 0)), h("tbody", null, rows))));
        continue;
      }
      const item = /^(?:[-*+] |\d+\. )/.exec(line);
      if (item) {
        const ordered = /^\d/.test(line), items: ReactElement[] = [];
        const pattern = ordered ? /^\d+\. (.*)$/ : /^[-*+] (.*)$/;
        while (i < lines.length && pattern.test(lines[i])) {
          const content = lines[i++].replace(pattern, "$1");
          const task = /^\[([ xX])\]\s+/.exec(content);
          items.push(task ? h("li", { key: items.length, className: "el-task" },
            h("span", { role: "img", "aria-label": task[1] === " " ? "Incomplete" : "Completed" }, task[1] === " " ? "☐" : "☑"),
            " ", inline(content.slice(task[0].length)))
            : h("li", { key: items.length }, inline(content)));
        }
        blocks.push(h(ordered ? "ol" : "ul", { key: blocks.length }, items)); continue;
      }
      const paragraph = [line]; i++;
      while (i < lines.length && lines[i].trim() && !startsBlock.test(lines[i]) && !tableAt(i)) paragraph.push(lines[i++]);
      blocks.push(h("p", { key: blocks.length }, inline(paragraph.join("\n"))));
    }
    return h("div", { className: "el-rich-text" }, blocks);
  }

  function IssueWork({ issue, connection, sectionId }: { issue: IssueDetailData; connection: RelaySnapshot | null; sectionId: string }) {
    const session = readySession(connection);
    const [state, setState] = useState<WorkState>({ status: "idle", reviews: [], messages: [] });
    const [navigationError, setNavigationError] = useState("");
    useEffect(() => {
      if (!session) {
        setState({ status: "idle", reviews: [], messages: [] });
        return;
      }
      let live = true;
      setState({ status: "loading", reviews: [], messages: [] });
      readIssueWork(session, issue).then(
        (result) => live && setState({ status: "ready", ...result }),
        (error: Error) => live && setState({ status: "error", message: error.message, reviews: [], messages: [] }),
      );
      return () => { live = false; };
    }, [session, issue.id, issue.identifier, issue.url, connection?.scope, connection?.generation]);

    async function open(item: { id: string; channelId: string; threadRootId?: string | null }, kind: "review" | "conversation") {
      setNavigationError("");
      // Offered only while the relay is ready, which has a scope; without one nothing opens.
      if (!connection?.scope) return;
      const scope = navigationScope(connection.scope);
      const target: HostTarget = kind === "review"
        ? { version: 1, kind: "plugin", pluginId: "enrichlayer.review", pageId: "reviews",
            params: { channel: item.channelId, review: item.id }, scope }
        : { version: 1, kind: "conversation", scope, channelId: item.channelId,
            messageId: item.threadRootId ?? item.id,
            ...(item.threadRootId ? { threadRootId: item.threadRootId } : {}) };
      const result = await ctx.navigation?.open(target);
      // Buzz's reason is a code (unavailable, not-found, ...): the person reads a sentence. A review opens in the Reviews
      // plugin's page, which may be off or missing.
      if (result && result.status !== "opened") setNavigationError(`Buzz could not open this ${kind}.`);
    }

    if (!session) return null;
    return h("section", { id: sectionId, tabIndex: -1, className: "el-buzz-work", "aria-label": "Buzz work" },
      h("h2", null, "Buzz work"),
      state.status === "loading" ? h("p", { role: "status", style: styles.subtle }, "Finding exact Buzz associations…") : null,
      state.status === "error" ? h("p", { role: "alert" }, state.message) : null,
      state.status === "ready" && !state.reviews.length && !state.messages.length
        ? h("p", { role: "status", style: styles.subtle }, "No matches found in the channels searched.") : null,
      state.reviews.length ? h("div", null,
        h("h3", null, "Reviews"),
        state.reviews.map((review) => h("article", { key: review.id },
          h("button", { type: "button", style: styles.button, onClick: () => void open(review, "review") }, review.title),
          h("p", { style: styles.meta }, `${review.channelId} · ${review.id.slice(0, 12)}`)))) : null,
      state.messages.length ? h("div", null,
        h("h3", null, "Conversations"),
        state.messages.map((message) => h("article", { key: message.id },
          h("button", { type: "button", style: styles.button, onClick: () => void open(message, "conversation") },
            message.threadRootId ? "Open thread" : "Open message"),
          h("p", null, message.content)))) : null,
      state.status === "ready" ? h("details", null,
        h("summary", null, `Search scope · ${state.channelsSearched} ${state.channelsSearched === 1 ? "channel" : "channels"} searched`),
        h("p", { style: styles.meta }, "Search includes up to 20 indexed matches and 50 recent messages per channel. Older unindexed links may be missing."),
        state.truncated ? h("p", { style: styles.meta }, "Only the first 25 loaded readable channels are eligible. The channel list or search coverage is incomplete.") : null) : null,
      navigationError ? h("p", { role: "alert" }, navigationError) : null);
  }

  // Adapter for shared UI HandoffRelay; same states and list semantics.
  function Relay({ stages, label }: { stages: JourneyStage[]; label: string }) {
    return h("ol", { className: "el-relay", "aria-label": label, "data-relay-min": relayMinWidth(stages) },
      stages.map((stage) => h("li", { key: stage.id, "data-status": stage.status, "aria-current": stage.current ? "step" : undefined },
        h("span", { className: "el-relay-node", "aria-hidden": true }),
        h("span", { className: "el-relay-label" }, stage.label),
        h("span", { className: "el-visually-hidden" }, stage.status === "done" ? ", done" : stage.status === "current" ? ", current" : stage.status === "stopped" ? ", stopped here" : ", not reached"),
        stage.spent != null ? h("span", { className: "el-relay-note" }, stage.current && stage.status === "current" ? `${formatSpan(stage.spent)} so far` : formatSpan(stage.spent)) : null)));
  }

  /** When something happened: the time, its full date as the tooltip, and how long ago. */
  const agoTime = (at: string) => h("time", { dateTime: at, title: new Date(at).toLocaleString() }, `${formatSpan(Date.now() - Date.parse(at))} ago`);

  function IssueJourney({ issue, sectionId }: { issue: IssueDetailData; sectionId: string }) {
    const stages = issueJourney(issue);
    const handoffs = issueHandoffs(issue);
    const events = issueEvents(issue);
    const recorded = issue.history?.nodes?.length ?? 0;
    return h("section", { id: sectionId, tabIndex: -1, className: "el-journey", "aria-label": "Journey" },
      h("h2", null, "Journey"),
      stages.length ? h(Relay, { stages, label: `${issue.identifier} workflow` }) : h("p", { style: styles.subtle }, "Linear returned no workflow for this team."),
      h("div", { className: "el-journey-columns" },
        h("div", null,
          h("h3", null, "Handoffs"),
          handoffs.length ? h("ul", { className: "el-handoffs" }, handoffs.map((handoff) => h("li", { key: handoff.id },
            h("span", null, handoff.from, " ", h("span", { className: "el-handoff-arrow" }, h("span", { "aria-hidden": "true" }, "→"), h("span", { className: "el-visually-hidden" }, " to ")), " ", handoff.to),
            agoTime(handoff.at))))
            : h("p", { style: styles.subtle }, issue.assignee ? `Assigned to ${issue.assignee.displayName}; no handoffs recorded.` : "Unassigned; no handoffs recorded.")),
        h("div", null,
          h("h3", null, "What happened"),
          events.length ? h("ul", { className: "el-events" }, events.slice(0, 8).map((event) => h("li", { key: event.id },
            h("span", null, event.text),
            agoTime(event.at))))
            : h("p", { style: styles.subtle }, "No state or assignee changes recorded yet."),
          recorded >= HISTORY_LIMIT ? h("p", { style: styles.meta }, "Only 50 recorded changes are shown, so some may be missing.") : null)));
  }

  function IssueDetail({ id, onBack, onOpen, panel = false }: { id: string; onBack?: () => void; onOpen?: (id: string) => void; panel?: boolean }) {
    const key = useKey(rt);
    const sectionPrefix = React.useId();
    const relayConnection = useRelayConnection(rt);
    const [state, retry] = useLinear(rt, key, QUERIES.issue, { id }, true);
    const [copied, setCopied] = useState(false);
    const [commentPages, setCommentPages] = useState<CommentPages>({ nodes: [], pageInfo: null, loading: false, error: "" });
    const commentGeneration = useRef(0);
    const issue = state.status === "ready" ? state.data.issue : null;
    const issueId = issue?.id;
    const comments = [...(issue?.comments?.nodes ?? []), ...commentPages.nodes]
      .filter((comment, index, all) => all.findIndex((other) => other.id === comment.id) === index);
    const commentPageInfo = commentPages.pageInfo ?? issue?.comments?.pageInfo;
    const commentLabel = `Comments (${comments.length}${commentPageInfo?.hasNextPage ? "+" : ""})`;
    const hasWorkSection = relayConnection?.status === "ready" && relayConnection.session;
    function jumpLink(section: string, label: string) {
      const identity = sectionPrefix + section;
      return h("a", { href: "#" + identity, onClick(event) {
        const target = document.getElementById(identity);
        if (!target) return;
        // Buzz owns the window hash. Keep this navigation inside this issue instance.
        event.preventDefault();
        target.focus({ preventScroll: true });
        target.scrollIntoView?.({ block: "start" });
      } }, label);
    }
    /** A linked issue: a button that opens it here when the view can, else a link to it. */
    function linkedIssue(linked: IssueLink) {
      return onOpen
        ? h("button", { type: "button", style: styles.button, onClick: () => onOpen(linked.identifier) }, `${linked.identifier} · ${linked.title}`)
        : h("a", { href: linked.url }, `${linked.identifier} · ${linked.title}`);
    }
    useEffect(() => {
      commentGeneration.current += 1;
      setCommentPages({ nodes: [], pageInfo: null, loading: false, error: "" });
    }, [issueId, key, state.data]);
    async function loadMoreComments() {
      if (!issue || commentPages.loading) return;
      const pageInfo = commentPages.pageInfo ?? issue.comments.pageInfo;
      if (!pageInfo?.hasNextPage || !pageInfo.endCursor) return;
      const generation = commentGeneration.current;
      const expectedIssue = issue.id;
      setCommentPages((previous) => ({ ...previous, loading: true, error: "" }));
      try {
        const data = await linearQuery(rt.queryHost, key, QUERIES.issueComments, { id: issue.id, after: pageInfo.endCursor });
        if (generation !== commentGeneration.current || data.issue?.id !== expectedIssue) return;
        // The page read, which the updater below takes (TypeScript narrows data.issue here, not inside it).
        const page = data.issue.comments;
        setCommentPages((previous) => ({
          nodes: [...previous.nodes, ...(page.nodes ?? [])],
          pageInfo: page.pageInfo,
          loading: false,
          error: "",
        }));
      } catch (error) {
        if (generation === commentGeneration.current) {
          setCommentPages((previous) => ({ ...previous, loading: false, error: errorText(error) }));
        }
      }
    }
    async function copyLink() {
      try {
        // Offered only with an issue shown; without one the copy fails, as it did.
        if (!issue) throw new Error("No Linear issue to copy.");
        await navigator.clipboard.writeText(issue.url);
        setCopied(true);
      } catch {
        setCopied(false);
      }
    }
    return h(
      "section",
      { "data-el-linear": "", "data-linear-view": "detail", "data-linear-panel": panel || undefined, style: styles.page, "aria-label": `Linear issue ${id}` },
      onBack
        ? h(
            "div",
            null,
            h("button", { type: "button", className: "el-back", onClick: onBack }, icon("M10 3L5 8l5 5M5 8h9"), "Back to issues"),
          )
        : null,
      key ? null : h(KeyForm),
      h(Status, {
        state,
        retry,
        empty: state.status === "ready" && !issue ? `Linear has no issue ${id} you can see.` : "",
      }),
      issue
        ? h(
            React.Fragment,
            null,
            h("header", { className: "el-detail-heading", "data-el-page-header": "" }, h("div", null,
              h("p", { className: "el-issue-id", style: { margin: "0 0 6px" } }, issue.identifier, h(RefreshNote, { states: [state], retry })),
              h("h1", { "data-el-page-title": "", style: { maxWidth: "42ch" } }, issue.title))),
            // Wide panes: a readable main column and a sticky sidebar with the properties, links,
            // journey, planning and Buzz work. One column below 60rem. The page is the only scroller.
            h("div", { className: "el-detail-layout" },
              h("div", { className: "el-detail-main" },
            h("nav", { className: "el-issue-nav", "aria-label": "Issue sections" },
              jumpLink("journey", "Journey"),
              issue.description ? jumpLink("description", "Description") : null,
              hasWorkSection ? jumpLink("work", "Buzz work") : null,
              comments.length ? jumpLink("comments", commentLabel) : null),
            h("section", {id:sectionPrefix+"description",tabIndex:-1,className:"el-description", "aria-label":"Description"}, h("h2", {style:{margin:"8px 0 0"}}, "Description"), issue.description
              ? h(RichText, { text: issue.description })
              : h("p", { style: styles.subtle }, "No description.")),
            h("section", { id: sectionPrefix+"comments", tabIndex:-1, "aria-label": "Comments", className:"el-comments" },
                h("h2", { style: { fontSize: "1rem" } }, "Comments"),
                comments.length ? comments.map((comment) => h("article", { key: comment.id, style: styles.comment },
                  h("p", { style: styles.meta }, `${comment.user?.displayName ?? "Integration"} · ${new Date(comment.createdAt).toLocaleString()}`),
                  h(RichText, { text: comment.body })))
                  : h("p", { style:styles.subtle }, "No comments yet."),
                commentPages.error ? h("p", { role: "alert" }, commentPages.error) : null,
                commentPageInfo?.hasNextPage ? h("button", { type: "button", style: styles.button, disabled: commentPages.loading, "aria-busy": commentPages.loading || undefined, onClick: loadMoreComments }, "Load more comments") : null,
                issue.comments.pageInfo ? h("p", { style: styles.meta }, `${comments.length} comments loaded`) : null)),
              h("aside", { className: "el-detail-side", "aria-label": "Issue properties" },
            h("dl", {className:"el-properties"},
              ([["Status",h(State,{state:issue.state})],["Priority",issue.priorityLabel ?? "No priority"],["Assignee",issue.assignee?.displayName ?? "Unassigned"],["Project",issue.project?.name ?? "No project"]] satisfies [string, ReactNode][]).map(([label,value])=>h("div",{key:label},h("dt",null,label),h("dd",null,value)))),
            h(
              "div",
              { style: styles.row, className: "el-detail-links" },
              issueIdFromUrl(issue.url) === issue.identifier?.toUpperCase()
                ? h("a", { href: issue.url, target: "_blank", rel: "noopener noreferrer", className: "el-direct-link" }, "Open in Linear") : null,
              h("button", { type: "button", className: "el-copy-link", style: {...styles.button,...styles.row}, onClick: copyLink }, icon("M6 10l4-4M5 11H4a3 3 0 010-6h3M9 5h3a3 3 0 010 6h-1"), "Copy Linear link"),
              h("span", { role: "status", style: styles.meta }, copied ? "Link copied." : ""),
            ),
            h(IssueJourney, { issue, sectionId: sectionPrefix + "journey" }),
            (issue.parent || issue.projectMilestone || issue.cycle || issue.relations?.nodes?.length || issue.inverseRelations?.nodes?.length) ? h("section", { className: "el-planning", "aria-label": "Planning and relationships" },
              h("h2", null, "Planning and relationships"),
              issue.parent ? h("p", null, "Parent: ", linkedIssue(issue.parent)) : null,
              issue.projectMilestone ? h("p", null, `Milestone: ${issue.projectMilestone.name}${issue.projectMilestone.targetDate ? ` · due ${issue.projectMilestone.targetDate}` : ""}`) : null,
              issue.cycle ? h("p", null, `Cycle: ${issue.cycle.name ?? `#${issue.cycle.number}`}${issue.cycle.startsAt ? ` · ${issue.cycle.startsAt}–${issue.cycle.endsAt ?? "open"}` : ""}`) : null,
              [...(issue.relations?.nodes ?? []).map((relation) => ({ type: relation.type, issue: relation.relatedIssue })),
                ...(issue.inverseRelations?.nodes ?? []).map((relation) => ({ type: `${relation.type} (inverse)`, issue: relation.issue }))]
                .filter((relation) => relation.issue?.id && relation.issue.identifier && relation.issue.url).map((relation) =>
                h("p", { key: `${relation.type}:${relation.issue.id}` }, `${relation.type}: `, linkedIssue(relation.issue)))) : null,
            h(IssueWork, { issue, connection: relayConnection, sectionId: sectionPrefix+"work" }))),
          )
        : null,
    );
  }

  function LinearPanel({ target }: { target: string }) {
    const id = issueIdFromUrl(target);
    if (!id) return h("p", { role: "alert", style: styles.page }, "This is not a Linear issue link.");
    return h(IssueDetail, { id });
  }

  return { IssueDetail, LinearPanel };
}

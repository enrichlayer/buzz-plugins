// The Reviews page, its panels and the conversation accessories, on the host's React. `apply` creates what the
// surfaces share (runtime.ts), builds each surface's components from it, and registers them with Buzz.
import type { Context } from "@buzz/author";
import { pipelineLink } from "./card-summary";
import { changeRoute } from "./change-record";
import { createChangeViews } from "./change-views";
import { createChannelTools } from "./channel-tools";
import { REVIEW_PANEL_ROUTE } from "./constants";
import { createConversationViews, messageFeedback } from "./conversation";
import { createDecisionViews } from "./decisions";
import { createDiffView } from "./diff-view";
import { createFileViews } from "./file-list";
import { reviewRoute } from "./discovery";
import { createGitLabConnection, isConnectRoute } from "./gitlab-connection";
import { conversation, panels } from "./host";
import { registerRepositoryPanel } from "./repository";
import { createReviewsPage } from "./page";
import { createPanels } from "./panels";
import { forgeLink } from "./provider";
import { createProviderReview } from "./provider-review";
import { createRelayHooks } from "./relay-hooks";
import { createReviewRuntime } from "./runtime";
import { createThreadViews } from "./thread";
import { createWorkspace } from "./workspace";

declare function announceVersion(): void;

const PAGE_ICON = "data:image/svg+xml," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h4M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4M7 12h4m-2-2v4m5-2h4"/></svg>');

export function apply(ctx: Context) {
  announceVersion(); // first, so EL Hub sees this version even if activation fails later
  const rt = createReviewRuntime(ctx);
  const { h } = rt;
  const diffView = { ...createDiffView(rt), ...createFileViews(rt) };
  const decisions = createDecisionViews(rt);
  const relayHooks = createRelayHooks(rt);
  const gitlabViews = createGitLabConnection(rt);
  const { Workspace } = createWorkspace(rt, diffView, decisions);
  const { OpenThreadButton, ReviewThreadEntry } = createThreadViews(rt, { Workspace });
  const { ReviewOpenForm, ChannelLinks } = createChannelTools(rt, { OpenThreadButton });
  const { ReviewPage } = createReviewsPage(rt, { Workspace, ReviewThreadEntry, ReviewOpenForm, ChannelLinks, ...decisions, ...relayHooks, ...gitlabViews, ...createChangeViews(rt) });
  const { ProviderReview } = createProviderReview(rt, diffView, gitlabViews);
  const { ThreadPanel, ProviderPanel, ReviewDecisionFeed } = createPanels(rt, { Workspace, ProviderReview, ...relayHooks });
  const { ReviewMessageActivity, ReviewComposerCard, ReviewPreview } = createConversationViews(rt, { OpenThreadButton, ...relayHooks, ...gitlabViews });

  panels(ctx)?.register({ id: "provider-review", title: "Provider review", matches: target =>
    typeof target === "string" && target.startsWith("enrichlayer.review:provider:"), component: ProviderPanel });
  panels(ctx)?.register({ id: "thread-review", title: "Review details", matches: (target) => typeof target === "string" && REVIEW_PANEL_ROUTE.test(target),
    addressable: true, keepOpen: true, component: ThreadPanel });
  conversation(ctx)?.registerLinkPreview?.({
    id: "code-review", title: "Code reviews and pipelines", order: -10, matches: url => !!forgeLink(url) || !!pipelineLink(url), rail: true, component: ReviewPreview,
  });
  // The message body is a signed interchange record. Give the conversation a
  // readable rendition; authority and action controls live in the review panel.
  ctx.conversation?.registerMessage?.({
    id: "visual-feedback", title: "Visual feedback", matches: message => Boolean(messageFeedback(message)),
    component: ({ message }) => {
      const value = messageFeedback(message);
      if (!value) return null;
      return h("div", null, h("strong", null, "Visual feedback"), value.summary && h("p", null, value.summary),
        h("span", null, value.findingResponses.length + " finding responses · " + value.pins.length + " pins"));
    },
  });
  ctx.conversation?.registerAccessory?.({ id: "thread-activity", title: "Review activity", placement: "message", component: ReviewMessageActivity });
  ctx.conversation?.registerAccessory?.({ id: "thread-review", title: "Review in this thread", placement: "composer", component: ReviewComposerCard });
  // Only Deck draws this panel (through ctx.panels.resolve, with DecisionFeedProps); opened by Buzz, it draws nothing.
  panels(ctx)?.register({ id: "decision-feed", title: "Requested reviews", matches: (target) => target === "enrichlayer.review:decision-feed",
    component: ReviewDecisionFeed });
  registerRepositoryPanel(rt);
  ctx.pages.register({
    id: "reviews",
    title: "Reviews",
    icon: PAGE_ICON,
    primary: true,
    route: { version: 1, validate: (params) => reviewRoute(params) !== null || isConnectRoute(params) || changeRoute(params) !== null },
    component: ReviewPage,
  });
}


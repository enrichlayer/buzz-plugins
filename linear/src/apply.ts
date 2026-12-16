// apply(ctx): everything the plugin adds to Buzz, in this order: its stylesheet (inserted once), the Ask agent tools
// and their confirmation notices, the saved views' sync, the credential helper's discovery, the link previews and
// message accessory, bare issue keys linked, the Linear page with its list, board and search, the issue panel, the For you sidebar card, and the Sprint tab of the weekly sprint tracks.
// The activation's shared state is one runtime (runtime.ts) every module takes.
import BUZZ_COMPONENT_CSS from "./standard/buzz-components.css?raw";
import { createAgentPanel } from "./agent-panel";
import { registerAgentTools } from "./agent-tools";
import { PAGE_ICON } from "./constants";
import { createControls } from "./controls";
import { discoverHelper } from "./credentials";
import { createForYou } from "./for-you-card";
import type { HostContext } from "./host-ui";
import { createIssueBoard } from "./issue-board";
import { createIssueDetail } from "./issue-detail";
import { registerIssueKeys } from "./issue-keys";
import { createIssueList } from "./issue-list";
import { createKeyForm } from "./key-form";
import { createLinearPage, readPanelUi } from "./linear-page";
import { linearIssueRoute, linearSprintRoute } from "./links";
import { registerPreviews } from "./previews";
import { createRuntime } from "./runtime";
import { startSavedViewSync } from "./saved-sync";
import { createSprintStore } from "./sprint";
import { createSprintUi } from "./sprint-ui";
import { issueIdFromUrl } from "./standard/linear-links";
import { AGENT_CSS, KEY_LINK_CSS, LINEAR_CSS, LINEAR_NATIVE_CSS } from "./styles";

/** The generated version block (VERSIONING.md) defines it; apply calls it first. */
declare function announceVersion(): void;

export function apply(ctx: HostContext): void {
  announceVersion(); // first, so EL Hub sees this version even if activation fails later
  const sheet = document.createElement("style");
  sheet.textContent = LINEAR_CSS + BUZZ_COMPONENT_CSS + LINEAR_NATIVE_CSS + AGENT_CSS + KEY_LINK_CSS;
  document.head.appendChild(sheet);
  ctx.effect?.(() => () => sheet.remove());
  const rt = createRuntime(ctx);
  registerAgentTools(rt);
  startSavedViewSync(rt);
  discoverHelper(rt);

  // The views, each made once for this activation. Making the key form reads which native store this system has, the
  // For you store reads this device's storage, and the panel and agent parts read which Buzz ui the host has.
  const controls = createControls(rt);
  const keyForm = createKeyForm(rt);
  const issueDetail = createIssueDetail(rt, controls, keyForm);
  const issueList = createIssueList(rt, controls);
  const issueBoard = createIssueBoard(rt, controls);
  const sprintStore = createSprintStore(rt);
  const sprint = createSprintUi(rt, sprintStore);
  const forYou = createForYou(rt, controls, sprintStore);
  const panels = readPanelUi(ctx);
  const askAgent = createAgentPanel(rt, panels.canPanel);
  const LinearPage = createLinearPage(rt, panels, { controls, keyForm, issueDetail, issueList, issueBoard, forYou, askAgent, sprint });

  registerPreviews(rt);
  // Linear draws no card under a message any more: what earlier versions stored for those cards is dropped.
  try {
    for (const key of ["enrichlayer.linear.hidden-previews.v1", "enrichlayer.linear.quiet-channels.v1"]) globalThis.localStorage?.removeItem(key);
  } catch {
    // Storage is blocked: nothing was stored.
  }
  registerIssueKeys(rt);
  ctx.pages.register({
    id: "issues",
    title: "Linear",
    layout: "workspace",
    icon: PAGE_ICON,
    primary: true,
    route: { version: 1, validate: (params) => linearIssueRoute(params) !== null || linearSprintRoute(params) },
    component: LinearPage,
  });
  ctx.panels.register({
    id: "issue",
    title: "Linear issue",
    matches: (url) => issueIdFromUrl(url) !== null,
    component: issueDetail.LinearPanel,
  });
  forYou.registerForYouCard();
  forYou.registerLinearSettings(ctx);
}

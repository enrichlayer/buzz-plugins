// The work panel: a work thread's checklist and questions, and its evidence, beside the thread.
import { evidenceKey } from "./capture";
import type { createEvidenceViews, EvidenceSelection } from "./evidence-views";
import type { CodingPanelProps, CodingSession } from "./host";
import { workMessageLink, type MessageLink } from "./message-links";
import type { PlanEvidence } from "./plan";
import { threadTitle, type createPlanViews, type OpenStepEvidence } from "./plan-views";
import type { createQuestionList, QuestionPart, RenderLink } from "./question-list";
import type { CodingRuntime } from "./runtime";
import BUZZ_COMPONENT_CSS from "./standard/buzz-components.css?raw";
import type { HostPanelContext } from "./standard/host";
import { CHOICE_CSS } from "./styles";

/** Whether a panel was opened from a thread, as the work panel needs. */
function hasRoot(context: HostPanelContext): context is HostPanelContext & { rootId: string } {
  return Boolean(context.rootId);
}

export function createWorkPanel({ ctx, React, h, useConnection, useThreadRead }: CodingRuntime, { ThreadPlan, OperatorQuestions, WorkEvidence }: {
  ThreadPlan: ReturnType<typeof createPlanViews>["ThreadPlan"];
  OperatorQuestions: ReturnType<typeof createQuestionList>;
  WorkEvidence: ReturnType<typeof createEvidenceViews>["WorkEvidence"];
}) {
  function WorkDetails({ context, close }: CodingPanelProps) {
    const connection = useConnection();
    if (connection.status !== "ready") return h("p", { role: "status" }, "Connect to Buzz to view work details.");
    if (!context?.channelId || !hasRoot(context)) return h("p", null, "Open a work thread to see its checklist and evidence.");
    return h(WorkDetailsBody, { key: JSON.stringify([connection.scope, connection.generation, context.channelId, context.rootId]),
      session: connection.session, scope: connection.scope, context, close });
  }
  // One thread read serves the questions and names the task in the plan header.
  function ChecklistView({ session, channelId, root, questionLink, openStepEvidence, messageLink }: {
    session: CodingSession; channelId: string; root: string; questionLink: RenderLink; openStepEvidence: OpenStepEvidence; messageLink: MessageLink;
  }) {
    const thread = useThreadRead(session, channelId, root, false);
    return h(React.Fragment, null,
      h(ThreadPlan, { session, channelId, threadRootId: root, panel: true, onEvidence: openStepEvidence, messageLink,
        title: threadTitle(thread.snapshot?.root?.id === root && thread.snapshot.root.channelId === channelId &&
          thread.snapshot.root.audience !== "agents" ? thread.snapshot.root : null) }),
      h(OperatorQuestions, { session, channelId, root, renderLink: questionLink, thread }));
  }
  function WorkDetailsBody({ session, scope, context, close }: {
    session: CodingSession; scope: string | undefined; context: HostPanelContext & { rootId: string }; close: () => void;
  }) {
    const [mode, setMode] = React.useState("Checklist");
    const evidenceTab = React.useRef<HTMLButtonElement>(null);
    const checklistTab = React.useRef<HTMLButtonElement>(null);
    const [selection, select] = React.useState<EvidenceSelection>({ filter: null, item: null });
    const [openError, setOpenError] = React.useState("");
    const { channelId, rootId: root, openMedia } = context;
    const messageLink = (messageId: string) => workMessageLink(ctx, { session, scope, channelId, root, messageId, close, setOpenError, keepDetails: true });
    const [sourceStep, setSourceStep] = React.useState<{ index: number; title: string; sourceKey: string } | null>(null);
    function openStepEvidence(ref: PlanEvidence, step: { index: number; title: string }) {
      const key = evidenceKey(ref.messageId, ref.kind, ref.url);
      setSourceStep({ ...step, sourceKey: key });
      select({ filter: null, item: { ...ref, key, label: ref.label ?? "Referenced evidence", categories: [] } });
      setMode("Evidence");
      evidenceTab.current?.focus();
    }
    function questionLink({ title, state, answer, messageId }: QuestionPart) {
      const done = state === "Answered";
      return h("a", messageLink(messageId),
        h("span", { className: "el-question-check", "data-complete": done, "aria-hidden": true }, done ? "✓" : state === "Cancelled" ? "–" : ""),
        h("span", null, h("span", { className: "el-question-label" }, title), h("small", null, answer ? state + " · " + answer : state)),
        h("span", { "aria-hidden": true }, "→"));
    }
    return h("section", { "data-el-choice": "", className: "el-work-details", "aria-label": "Work details" },
      h("style", null, CHOICE_CSS + BUZZ_COMPONENT_CSS),
      h("div", { role: "group", "aria-label": "Work panel view", className: "el-choice-tabs" },
        ["Checklist", "Evidence"].map((label) => h("button", { key: label, ref: label === "Evidence" ? evidenceTab : checklistTab, type: "button", "aria-pressed": mode === label,
          "data-selected": mode === label, onClick: () => setMode(label) }, label))),
      mode === "Evidence" && sourceStep && sourceStep.sourceKey === selection.item?.key &&
        h("p", { className: "el-step-source" }, h("button", { type: "button", "data-el-button": "link", onClick: () => {
          setMode("Checklist");
          checklistTab.current?.focus();
        } }, "Back to checklist"), `Step ${sourceStep.index + 1} · ${sourceStep.title}`),
      mode === "Checklist" ? h(ChecklistView, { session, channelId, root, questionLink, openStepEvidence, messageLink })
        : h(WorkEvidence, { session, channelId, root, openMedia, selection, select, messageLink }),
      openError && h("p", { role: "alert" }, openError));
  }

  return WorkDetails;
}

// Coding controls' agent tools: coding_update_plan (the thread's work plan) and coding_ask_question (a question for a
// person in the thread), and the instructions sent with every agent turn.
import { codingQuestion } from "./coding-question";
import { HEX_64, ID } from "./constants";
import type { ToolArgs } from "./host";
import { codingPlan, PLAN_EVIDENCE_KINDS, PLAN_ISSUE, PLAN_STATES, PLAN_TIME } from "./plan";
import { thrownField } from "./standard/errors";
import type { HostAgents, ToolClient, ToolContext } from "./standard/host";

/** What a Coding controls tool does with a call: its reply to the agent. */
export type CodingToolBody = (client: ToolClient, context: ToolContext, args: ToolArgs) => Promise<string>;

/**
 * Agent tools across the plugins: names are <plugin>_<verb_object>; a description says when to use the
 * tool, then its inputs, then "Read-only." or "Writes: …"; errors read "<Plugin name>: <sentence>.".
 * A cancellation (the client's abort reason or an AbortError) passes through unchanged.
 */
export function codingToolCall(call: CodingToolBody): CodingToolBody {
  return async (client, context, args) => {
    try {
      return await call(client, context, args);
    } catch (error) {
      if ((client?.signal?.aborted && error === client.signal.reason) || thrownField(error, "name") === "AbortError") throw error;
      let message = String(thrownField(error, "message") ?? error).trim().replace(/^Coding controls:\s*/, "");
      if (!/[.!?]$/.test(message)) message += ".";
      throw new Error(`Coding controls: ${message}`, { cause: error });
    }
  };
}

export function registerCodingAgentTools(agents: Partial<HostAgents> | undefined): void {
  if (!agents?.addTool) return;
  const locks = new Map<string, Promise<unknown>>();
  agents.addTool({ name: "coding_update_plan", description:
    "Use for multi-step work in a coding thread: create, update or read the thread's shared task list. " +
    "Inputs: items, the complete list (omit to read the latest state), each with text and status plus optional criterion, questionEvent, " +
    "evidence, detail, issue, blocker, waits and results; ifRevision when updating from a previous read. " +
    "Writes: the work-plan message in this thread, created or edited in place (nothing when reading).",
    inputSchema: { type: "object", additionalProperties: false, properties: {
      items: { type: "array", minItems: 1, maxItems: 32, items: { type: "object", additionalProperties: false,
        required: ["text", "status"], properties: { text: { type: "string", minLength: 1, maxLength: 240 },
          status: { type: "string", enum: Object.keys(PLAN_STATES) },
          criterion: { type: "string", minLength: 1, maxLength: 240, description: "Observable completion criterion for this step." },
          questionEvent: { type: "string", pattern: HEX_64.source, description: "Exact questionEvent returned by coding_ask_question in this thread." },
          evidence: { type: "array", maxItems: 8, items: { type: "object", additionalProperties: false,
            required: ["messageId", "kind", "url"], properties: {
              messageId: { type: "string", pattern: HEX_64.source, description: "ID of the source message in this thread." },
              kind: { type: "string", enum: PLAN_EVIDENCE_KINDS },
              url: { type: "string", minLength: 1, maxLength: 2048, description: "Exact posted attachment URL or canonical full review URL." },
              label: { type: "string", minLength: 1, maxLength: 240 },
            } } },
          detail: { type: "string", minLength: 1, maxLength: 240, description: "One line about the step: why it was skipped, or what it produced." },
          issue: { type: "string", pattern: PLAN_ISSUE.source, description: "Issue key this step works on, such as ABC-123." },
          blocker: { type: "object", additionalProperties: false, required: ["what"], description: "Only for a blocked step: what blocks it.",
            properties: { what: { type: "string", minLength: 1, maxLength: 240 }, note: { type: "string", minLength: 1, maxLength: 240 },
              issue: { type: "string", pattern: PLAN_ISSUE.source } } },
          waits: { type: "array", maxItems: 4, description: "What an unfinished step waits on, such as CI, a deploy or a reviewer.",
            items: { type: "object", additionalProperties: false, required: ["what"], properties: {
              what: { type: "string", minLength: 1, maxLength: 240 },
              until: { type: "string", format: "date-time", pattern: PLAN_TIME.source, description: "ISO 8601 time with a zone after which the wait is overdue." },
              note: { type: "string", minLength: 1, maxLength: 240 }, issue: { type: "string", pattern: PLAN_ISSUE.source } } } },
          results: { type: "array", maxItems: 8, description: "What the step produced, such as a merged change or a report.",
            items: { type: "object", additionalProperties: false, required: ["title"], properties: {
              title: { type: "string", minLength: 1, maxLength: 240 }, url: { type: "string", minLength: 9, maxLength: 2048, pattern: "^https://\\S+$", description: "https link to the result." },
              note: { type: "string", minLength: 1, maxLength: 240 } } } } } } },
      ifRevision: { type: "string", pattern: HEX_64.source } } },
    call: codingToolCall((client, context, args) => codingPlan(client, context, args, locks)) });
  agents.addTool({ name: "coding_ask_question", description:
    "Use when a decision in a coding thread needs a person: ask a multiple-choice question in the thread and read the answer. " +
    "Inputs: key (stable per decision), question, options (1-8), optional allowOther, and answerEvent (the reply's event ID when woken by one); " +
    "the same key, question and options recover a pending answer. The answer is input for the task and grants no permissions. " +
    "Writes: the question message in this thread (nothing when only reading an answer).",
    inputSchema: { type: "object", additionalProperties: false, required: ["key", "question", "options"],
      properties: { key: { type: "string", pattern: ID.source, description: "A stable identifier for this decision within this thread." },
        question: { type: "string", minLength: 1, maxLength: 2000 },
        options: { type: "array", minItems: 1, maxItems: 8, uniqueItems: true, items: { type: "string", minLength: 1, maxLength: 80 } },
        allowOther: { type: "boolean" },
        answerEvent: { type: "string", pattern: HEX_64.source, description: "When woken by a reply, provide its event ID for an immediate check of the question's accepted answer." } } },
    call: codingToolCall((client, context, args) => codingQuestion(client, context, args, locks)) });
  agents.addInstructions?.({ id: "coding-thread", text:
    "For multi-step work in a coding thread, use coding_update_plan at the start and update the same list when tasks start or finish. Use Buzz send for meaningful progress while you work, with audience everyone, final false and the triggering request ID when available. " +
    "For work-plan steps, include an observable criterion when known. Bind evidence with its exact posted messageId, attachment kind and URL; use the questionEvent from coding_ask_question for a related decision. Keep those fields when updating a step. " +
    "Mark a step blocked with a blocker naming what blocks it, or skipped with a detail saying why. Add waits for CI, deploys or reviewers a step waits on, results for what a finished step produced, and the issue key it works on. The tool records when each blocker and wait began. " +
    "When sharing a visual-evidence run, use send with files to post its capture.json and the corresponding artifacts together in the work thread. Keep their original names. Include the published review URL when available. " +
    "Use coding_ask_question for each decision that needs the operator, with a separate stable key so each question has its own checklist item and reply branch. After a !choose reply, call coding_ask_question with the same question and key to read the signed answer before continuing." });
}

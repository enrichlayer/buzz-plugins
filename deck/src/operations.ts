// The el-deck commands the Operator page runs: their reviewed argument lists, the saved GitLab project, and the dispatch
// breaker with its independent readback.
import type { DeckController } from "./controller";
import { list } from "./standard/json";
import { text } from "./values";

/** workbenchArgs' fields: a new session's issue and quotas, or an existing session with its command or submission. */
export type WorkbenchOptions = Readonly<{
  issue?: string;
  ttlHours?: number;
  maxBytes?: number;
  maxArtifacts?: number;
  session?: string;
  command?: string;
  submission?: unknown;
  postLinear?: boolean;
}>;

export const OPERATION_ID = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,199}$/;
export const ISSUE_ID = /^[A-Z][A-Z0-9]+-\d+$/;
const GITLAB_PROJECT = /^[A-Za-z0-9_-][A-Za-z0-9_.-]*(\/[A-Za-z0-9_-][A-Za-z0-9_.-]*)+$/;
// Keep the existing key so both GitLab views use the saved project.
export const GITLAB_PROJECT_STORAGE_KEY = "enrichlayer.operator.mr-project";

/** The trimmed GitLab namespace/project, or "" when it is not one. */
export function validatedGitLabProject(value: string): string {
  const project = value.trim();
  return project.length <= 300 && GITLAB_PROJECT.test(project) ? project : "";
}

/** el-deck workflow arguments: run a workflow, or resume a run with a decision. */
export function workflowArgs(action: string, id: string, decision = "approve"): string[] {
  if (!OPERATION_ID.test(id ?? "")) throw new Error("Enter an exact workflow ID.");
  if (action === "run") return ["workflow", "run", id];
  if (action === "resume") {
    if (decision !== "approve" && decision !== "reject") throw new Error("Choose approve or reject.");
    return ["workflow", "resume", id, decision === "reject" ? "--reject" : "--approve"];
  }
  throw new Error("Unknown workflow action.");
}

/** el-deck workbench arguments within the reviewed bounds: create, inspect, exec, finalize or gc. */
export function workbenchArgs(action: string, options: WorkbenchOptions = {}): string[] {
  if (action === "gc") return ["workbench", "gc"];
  if (action === "create") {
    const args = ["workbench", "create", "--ttl-hours", String(options.ttlHours ?? 24), "--max-bytes", String(options.maxBytes ?? 67_108_864), "--max-artifacts", String(options.maxArtifacts ?? 200)];
    if (options.issue) {
      if (!ISSUE_ID.test(options.issue)) throw new Error("Enter an exact Linear issue ID, such as DEV-123.");
      args.push("--issue", options.issue);
    }
    if (!Number.isInteger(options.ttlHours ?? 24) || (options.ttlHours ?? 24) < 1 || (options.ttlHours ?? 24) > 168 ||
      !Number.isInteger(options.maxBytes ?? 67_108_864) || (options.maxBytes ?? 67_108_864) < 1_048_576 || (options.maxBytes ?? 67_108_864) > 268_435_456 ||
      !Number.isInteger(options.maxArtifacts ?? 200) || (options.maxArtifacts ?? 200) < 1 || (options.maxArtifacts ?? 200) > 1000) {
      throw new Error("Workbench quotas exceed the reviewed bounds.");
    }
    return args;
  }
  if (!OPERATION_ID.test(options.session ?? "")) throw new Error("Enter an exact workbench session ID.");
  if (action === "inspect") return ["workbench", "inspect", options.session ?? ""];
  if (action === "exec") {
    const command = text(options.command, 16_000)?.trim();
    if (!command) throw new Error("Enter a command for the constrained workbench.");
    return ["workbench", "exec", options.session ?? "", "--command", command];
  }
  if (action === "finalize") {
    if (!options.submission || typeof options.submission !== "object" || Array.isArray(options.submission)) {
      throw new Error("A structured workbench submission is required.");
    }
    const args = ["workbench", "finalize", options.session ?? "", "--submission-file", "/dev/stdin"];
    if (options.postLinear === true) args.push("--post-linear");
    return args;
  }
  throw new Error("Unknown workbench action.");
}

/** Pauses (abort) or resumes dispatch claims, and returns the status that confirms it. */
export async function changeDispatchBreaker(controller: Pick<DeckController, "request">, action: string): Promise<string> {
  if (action !== "abort" && action !== "resume") throw new Error("Unknown dispatch breaker action.");
  await controller.request(`dispatch.${action}`);
  const result = await controller.request("dispatch.status");
  const status = list(result.data?.lines).join("\n");
  if (!status) throw new Error(`Dispatch ${action} ran, but its state could not be read back.`);
  const tripped = /circuit-breaker:\s*TRIPPED/i.test(status);
  const clear = /circuit-breaker:\s*clear/i.test(status);
  if ((action === "abort" && !tripped) || (action === "resume" && !clear)) {
    throw new Error(`Dispatch ${action} was not confirmed by the independent status readback.`);
  }
  return status;
}


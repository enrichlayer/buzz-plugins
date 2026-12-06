// GitLab checks: how a pipeline, job or bridge status is drawn, a pipeline's job counts, whether a commit failed; and the
// dispatch circuit breaker's state in el-deck's status output.
import type { Commit, DownstreamPipeline, Pipeline, PipelineJob, PipelineStage } from "./types";
/** Each shape a check is drawn with (its kind), with its label and the word its count is given with. */
export const CHECK_KINDS: Readonly<Record<string, readonly [label: string, word: string]>> = {
  success: ["Passed", "passed"], failed: ["Failed", "failed"], running: ["Running", "running"],
  pending: ["Queued", "queued"], canceled: ["Canceled", "canceled"], manual: ["Manual", "manual"],
  skipped: ["Skipped", "skipped"], unknown: ["Unknown status", "unknown"],
};
/** The check shape a GitLab pipeline, job or bridge status is drawn with. */
export function checkKind(status: unknown): string {
  if (typeof status !== "string") return "unknown";
  if (status === "canceling") return "canceled";
  if (["created", "pending", "preparing", "waiting_for_resource", "scheduled"].includes(status)) return "pending";
  return Object.hasOwn(CHECK_KINDS, status) ? status : "unknown";
}
export const stageJobs = (stages: PipelineStage[] | null | undefined): PipelineJob[] => (Array.isArray(stages) ? stages : []).flatMap((stage) => Array.isArray(stage?.jobs) ? stage.jobs : []);
export const downstreamOf = (pipeline: Pipeline | null | undefined): (DownstreamPipeline | null)[] => Array.isArray(pipeline?.downstream) ? pipeline.downstream : [];
export const downstreamFailed = (entry: DownstreamPipeline | null): boolean => entry?.status === "failed" || entry?.pipeline?.status === "failed" ||
  stageJobs(entry?.pipeline?.stages).some((job) => job?.status === "failed");
/** "4 passed, 1 failed, 96 manual" over a pipeline's jobs and its downstream pipelines' jobs. */
export function checksSummary(pipeline: Pipeline | null | undefined): string {
  const counts: Record<string, number> = {};
  const jobs = [...stageJobs(pipeline?.stages), ...downstreamOf(pipeline).flatMap((entry) => stageJobs(entry?.pipeline?.stages))];
  for (const job of jobs) counts[checkKind(job?.status)] = (counts[checkKind(job?.status)] ?? 0) + 1;
  return Object.keys(CHECK_KINDS).filter((kind) => counts[kind]).map((kind) => `${counts[kind]} ${CHECK_KINDS[kind][1]}`).join(", ");
}
/** Whether a commit's pipeline, any of its jobs, or any downstream pipeline failed. */
export function commitHasFailure(commit: Commit | null | undefined): boolean {
  const pipeline = commit?.pipeline;
  return pipeline?.status === "failed" || stageJobs(pipeline?.stages).some((job) => job?.status === "failed") ||
    downstreamOf(pipeline).some(downstreamFailed);
}
export function breakerState(output: string | null | undefined): "paused" | "running" | "unknown" {
  return /circuit-breaker:\s*TRIPPED/i.test(output ?? "") ? "paused" : /circuit-breaker:\s*clear/i.test(output ?? "") ? "running" : "unknown";
}

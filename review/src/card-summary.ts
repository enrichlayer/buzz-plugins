// Sent link cards read metadata only. Opening the review remains a separate, message-checked action.
import type { GitLabAccess } from "./gitlab-access";
import { providerCall, type ForgeLink } from "./provider";
import type { ReviewRuntime } from "./runtime";
import { fieldOf, isPlainObject } from "./standard/json";

export function pipelineLink(url: string) {
  const match = /^https:\/\/gitlab\.com\/([\w][\w.-]*(?:\/[\w][\w.-]*)+)\/-\/pipelines\/([1-9]\d{0,14})\/?(?:[?#].*)?$/.exec(url);
  if (!match) return null;
  const [, repo, number] = match;
  return { repo, number, url: "https://gitlab.com/" + repo + "/-/pipelines/" + number, name: "GitLab" as const, pipeline: true as const };
}
type CardLink = ForgeLink | NonNullable<ReturnType<typeof pipelineLink>>;
type Summary = { title: string; caption: string };
const join = (...parts: unknown[]) => parts.filter(Boolean).join(" · ");
const label = (value: unknown) => typeof value === "string" ? value.trim().slice(0, 300) : "";
const status = (value: unknown) => label(value).replaceAll("_", " ").replace(/^./, c => c.toUpperCase());

async function summary(rt: ReviewRuntime, link: CardLink, access: GitLabAccess, viewer: string): Promise<Summary | undefined> {
  const api = rt.gitlab.reader();
  const repo = link.repo.split("/").at(-1);
  const project = "projects/" + encodeURIComponent(link.repo);
  if ("pipeline" in link) {
    if (!api) return;
    const path = project + "/pipelines/" + link.number;
    const run = await api.get(path);
    if (!isPlainObject(run) || run.web_url !== link.url || String(run.id) !== link.number || !label(run.status)) return;
    const seconds = typeof run.duration === "number" && run.duration >= 0 ? Math.floor(run.duration) : null;
    const duration = seconds === null ? "" : (seconds >= 60 ? Math.floor(seconds / 60) + "m " : "") + seconds % 60 + "s";
    let stage = "";
    if (run.status === "failed") {
      const jobs = await api.get(path + "/jobs?scope=failed&per_page=20").catch(() => null);
      if (Array.isArray(jobs)) {
        const failed = jobs.find(job => isPlainObject(job) && job.status === "failed" && !job.allow_failure);
        stage = label(fieldOf(failed, "stage"));
      }
    }
    return { title: join(status(run.status), repo + " #" + link.number), caption: join(stage && "Failed at " + stage, duration, label(run.ref) || "GitLab CI") };
  }
  const ref = repo + (link.name === "GitLab" ? "!" : "#") + link.number;
  if (link.name === "GitLab" && api) {
    const path = project + "/merge_requests/" + link.number;
    const mr = await api.get(path).catch(() => null);
    if (isPlainObject(mr) && mr.web_url === link.url && label(mr.title)) {
      const ci = status(fieldOf(mr.head_pipeline, "status"));
      const state = mr.state !== "opened" ? status(mr.state) : mr.draft ? "Draft" :
        mr.detailed_merge_status === "mergeable" ? "Mergeable" : "Open";
      const approval = mr.state === "opened" ? await api.get(path + "/approvals").catch(() => null) : null;
      const votes = fieldOf(approval, "approved_by");
      const count = Array.isArray(votes) ? votes.length : undefined;
      return { title: label(mr.title), caption: join(state, ci && "CI " + ci,
        count !== undefined && count + (count === 1 ? " approval" : " approvals"), ref, label(fieldOf(mr.author, "username"))) };
    }
  }
  if (link.name === "GitHub" && rt.ctx.host?.request) {
    const response = await rt.ctx.host.request({ method: "GET", url: "https://api.github.com/repos/" + link.repo + "/pulls/" + link.number, timeoutMs: 10000 }).catch(() => null);
    if (response?.status === 200) {
      const pr: unknown = JSON.parse(response.body);
      if (isPlainObject(pr) && pr.html_url === link.url && label(pr.title)) {
        return { title: label(pr.title), caption: join(pr.merged ? "Merged" : pr.draft ? "Draft" : status(pr.state), ref, label(fieldOf(pr.user, "login"))) };
      }
    }
  }
  if (access.helper === "present" && viewer) {
    const result = await providerCall(rt.ctx.host, { action: "read", titleOnly: true, url: link.url, viewer });
    if (result.url === link.url && label(result.title)) return { title: label(result.title), caption: ref };
  }
}

// Share simultaneous reads and bound CLI fan-out. Changing account or relay invalidates every result.
export function createCardReader(rt: ReviewRuntime) {
  const { useEffect, useState } = rt.React;
  const reads = new WeakMap<GitLabAccess, Map<string, Promise<Summary | undefined>>>();
  const queue: (() => void)[] = [];
  let active = 0;
  return function useCard(link: CardLink | null, access: GitLabAccess, viewer: string) {
    const [value, setValue] = useState<{ key: string; access: GitLabAccess; data: Summary | undefined }>();
    const key = link && viewer + ":" + link.url;
    const [refresh, setRefresh] = useState(0);
    useEffect(() => {
      if (!key) return;
      let last = Date.now();
      const onFocus = () => {
        if (Date.now() - last < 60_000) return;
        last = Date.now();
        setRefresh(n => n + 1);
      };
      window.addEventListener("focus", onFocus);
      return () => window.removeEventListener("focus", onFocus);
    }, [key]);
    useEffect(() => {
      if (!link || !key || access.checking || rt.gitlab.snapshot() !== access) return;
      let mounted = true;
      const pending = reads.get(access) ?? new Map<string, Promise<Summary | undefined>>();
      reads.set(access, pending);
      let request = pending.get(key);
      if (!request) {
        request = (async () => {
          if (active >= 4) await new Promise<void>(resolve => queue.push(resolve));
          else active++;
          try {
            if (rt.gitlab.snapshot() !== access) return;
            return await summary(rt, link, access, viewer);
          } catch { return; }
          finally {
            const next = queue.shift();
            if (next) next(); else active--;
          }
        })();
        pending.set(key, request);
        void request.then(() => pending.delete(key));
      }
      void request.then(data => { if (mounted) setValue({ key, access, data }); });
      return () => { mounted = false; };
    }, [key, access, refresh]);
    return value?.key === key && value.access === access ? value.data : undefined;
  };
}

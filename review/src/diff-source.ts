// A review's diff from a local Git or JJ checkout, read-only: the checkout is named explicitly and never changed.
import { MAX_DIFF } from "./constants";
import { truthy } from "./guards";
import { spawns, type HostProcess, type ReviewHost } from "./host";

/** The revisions a diff is read between: the merge base (when named) and the head. */
export type DiffRevisions = Readonly<{ commit: string; mergeBase: string | null }>;

export async function loadLocalDiff(host: ReviewHost, adapter: string, directory: string, review: DiffRevisions, signal?: AbortSignal) {
  if (!["git", "jj"].includes(adapter)) throw new Error("Choose Git or JJ.");
  signal?.throwIfAborted();
  if (!spawns(host) || typeof host.resolveDirectory !== "function") {
    throw new Error("Local Git/JJ diff loading requires the desktop host.");
  }
  const cwd = await host.resolveDirectory(directory, { create: false });
  const args = adapter === "git"
    ? review.mergeBase
      // A revision range also prevents Git from interpreting two object IDs as file paths outside a checkout.
      ? ["diff", "--no-ext-diff", "--no-textconv", `${review.mergeBase}..${review.commit}`, "--"]
      : ["show", "--format=", "--no-ext-diff", "--no-textconv", review.commit, "--"]
    : review.mergeBase
      ? ["diff", "--git", "--from", review.mergeBase, "--to", review.commit]
      : ["diff", "--git", "-r", review.commit];
  let output = "";
  let diagnostic = "";
  let child: HostProcess | undefined;
  const timeout = new AbortController();
  const timer = setTimeout(() => timeout.abort(), 30_000);
  const stop = () => child?.kill();
  timeout.signal.addEventListener("abort", stop, { once: true });
  signal?.addEventListener("abort", stop, { once: true });
  try {
    child = await host.spawn(adapter, {
      args,
      cwd,
      onStdout(chunk) {
        output += chunk;
        if (output.length > MAX_DIFF) timeout.abort(new Error("This diff is too large to show."));
      },
      onStderr(chunk) {
        if (diagnostic.length < 65_536) diagnostic = `${diagnostic}${chunk}`.slice(0, 65_536);
      },
    });
    await child.end();
    const code = await child.exited;
    if (timeout.signal.aborted || signal?.aborted) {
      throw timeout.signal.reason ?? signal?.reason ?? new Error("Diff loading was cancelled.");
    }
    if (code !== 0) {
      const missingObjects = /invalid revision range|bad (?:object|revision)|unknown revision|no such revision|cannot resolve revision|revision .{1,120} (?:does not exist|doesn.t exist)/i.test(diagnostic);
      let message = `${adapter === "git" ? "Git" : "JJ"} could not load this diff. Check the checkout and try again.`;
      if (adapter === "git" && /not a git repository/i.test(diagnostic)) {
        message = "Choose a Git checkout containing this review’s commits. The selected directory is not a Git repository.";
      } else if (adapter === "jj" && /there is no jj repo|not a jj repo/i.test(diagnostic)) {
        message = "Choose a JJ workspace containing this review’s commits. The selected directory is not a JJ workspace.";
      } else if (missingObjects) {
        const range = [review.mergeBase, review.commit].filter(truthy).map((value) => value.slice(0, 12)).join(" → ");
        message = `This checkout could not resolve the review revisions (${range}). Fetch the missing revisions or choose a checkout that contains them.`;
      }
      const error: Error & { detail?: string } = new Error(message);
      error.detail = diagnostic.trim();
      throw error;
    }
    return output;
  } finally {
    clearTimeout(timer);
    timeout.signal.removeEventListener("abort", stop);
    signal?.removeEventListener("abort", stop);
  }
}

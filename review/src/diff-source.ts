export async function loadLocalDiff(host, adapter, directory, review, signal) {
  if (!["git", "jj"].includes(adapter)) throw new Error("Choose Git or JJ.");
  signal?.throwIfAborted();
  if (typeof host.spawn !== "function" || typeof host.resolveDirectory !== "function") {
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
  let child;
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
        const range = [review.mergeBase, review.commit].filter(Boolean).map((value) => value.slice(0, 12)).join(" → ");
        message = `This checkout could not resolve the review revisions (${range}). Fetch the missing revisions or choose a checkout that contains them.`;
      }
      const error = new Error(message);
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

function hostedCloneUrls(values) {
  return values.filter(url => /^https:\/\/[a-f0-9]{32}\.artifacts\.cloudflare\.net\/git\/[\w-]+\/[\w.-]+\.git$/.test(url));
}

async function providerCall(host, input, signal) {
  let data = "";
  signal?.throwIfAborted();
  const child = await host.spawn("review-provider", { args: [], onStdout(chunk) {
    if (data.length <= MAX_DIFF * 4) data += chunk;
  } });
  const stop = () => child.kill();
  signal?.addEventListener("abort", stop, { once: true });
  const timer = setTimeout(stop, 180000);
  try {
    if (signal?.aborted) stop();
    await child.end(JSON.stringify(input));
    const code = await child.exited;
    signal?.throwIfAborted();
    if (data.length > MAX_DIFF * 4) throw new Error("Review exceeds the desktop size limit.");
    const result = JSON.parse(data || "{}");
    if (code || result.error) throw new Error(result.error || "Review helper stopped. Refresh before retrying.");
    return result;
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener("abort", stop);
  }
}

export async function loadReviewDiff(host, review, { hosted, adapter, directory, signal } = {}) {
  if (!hosted) return { diff: await loadLocalDiff(host, adapter, directory, review, signal),
    label: String(adapter).toUpperCase() + " · " + directory };
  const { id, commit, mergeBase, viewer, cloneUrls } = review;
  const result = await providerCall(host, { action: "artifacts", id, commit, mergeBase, viewer, cloneUrls }, signal);
  if (result.commit !== commit || typeof result.diff !== "string") throw new Error("Hosted revision was not confirmed.");
  return { diff: result.diff, label: "Artifacts · " + commit.slice(0, 12) };
}

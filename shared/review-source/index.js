// load a review's diff from its hosted repository, with no local
// checkout. The signed review root names up to five clone URLs, its head and
// (usually) its merge base. This module fetches just those commits into one
// plugin-owned bare repository and diffs them with the declared `git` process.
//
// It is browser-side code for stock Buzz: no imports, only `host.spawn("git")`
// and `host.resolveDirectory`. The read token comes from the caller's `access`
// function, lives in memory, and reaches git through that one process's
// environment: never argv, never the repository config, never localStorage.

const COMMIT = /^[0-9a-f]{40,64}$/;
const CLONE_URL = /^(?:https|file):\/\/[A-Za-z0-9._~\-/:%+@,=[\]]+$/;
const TOKEN = /^[\x21-\x7e]{1,4096}$/;
const REF_ROOT = "refs/el-review/";
const MAX_DIFF = 16 * 1024 * 1024;
const MAX_CLONES = 5;

export const REVIEW_CACHE_DIRECTORY = "~/.cache/enrichlayer/buzz-review-source";
/** The cache keeps at most this many reviews and this many bytes of objects. */
export const REVIEW_CACHE_LIMITS = Object.freeze({ maxBytes: 2 * 1024 ** 3, maxReviews: 12 });

/**
 * `code` is one of: `desktop-required`, `no-source`, `token-missing`,
 * `token-refused`, `not-found`, `too-large`, `unavailable`. `detail` carries
 * git's own words with any token removed, for a disclosure, not a headline.
 */
export class HostedDiffError extends Error {
  constructor(code, message, detail = "") {
    super(message);
    this.name = "HostedDiffError";
    this.code = code;
    this.detail = detail;
  }
}

/**
 * One clone URL in the only spelling this module will use, or `null`.
 *
 * A root's clone URL is written by whoever opened the review. Git and a URL
 * parser disagree about some spellings (`https://good.example\@evil.example/`
 * is host `good.example` to one and `evil.example` to the other), and the
 * token is issued for the host the parser sees. So nothing ambiguous is
 * accepted: no user name, backslash, encoded slash or backslash, query or
 * fragment; and the URL is rebuilt from its parsed parts.
 */
export function canonicalCloneUrl(value) {
  const text = String(value ?? "").trim();
  if (!CLONE_URL.test(text) || text.length > 2048 || text.includes("@") || /%5c|%2f|%00|%0a|%0d|%40|\/\.\.?(?:\/|$)/i.test(text)) return null;
  let url;
  try {
    url = new URL(text);
  } catch {
    return null;
  }
  if (url.username || url.password || url.search || url.hash) return null;
  if (url.protocol === "https:") {
    if (!url.hostname || url.pathname.length < 2) return null;
    return `https://${url.host}${url.pathname}`;
  }
  if (url.protocol === "file:") {
    // A path that starts with two slashes is a network share to git on Windows.
    if (url.hostname || url.pathname.length < 2 || url.pathname.startsWith("//")) return null;
    return `file://${url.pathname}`;
  }
  return null;
}

/** The usable clone URLs of a review root, canonical, in the order it states them. */
export function hostedCloneUrls(values) {
  const urls = [];
  for (const value of values ?? []) {
    const url = canonicalCloneUrl(value);
    if (url && !urls.includes(url)) urls.push(url);
  }
  return urls.slice(0, MAX_CLONES);
}

// Git must not read the reviewer's own configuration here: a diff setting
// would change the reviewed bytes, and a credential helper or URL rewrite
// would decide where the token goes.
const GIT_SETTINGS = [
  "-c", "credential.helper=",
  "-c", "protocol.allow=never",
  "-c", "protocol.https.allow=always",
  "-c", "protocol.file.allow=always",
  "-c", "http.followRedirects=false",
  "-c", "gc.auto=0",
  "-c", "maintenance.auto=false",
];

function scrub(text, token) {
  let value = String(text ?? "");
  if (token) value = value.split(token).join("[token]");
  return value.replace(/authorization:[^\r\n]*/gi, "Authorization: [removed]").trim().slice(0, 4000);
}

async function runGit(host, directory, args, options = {}) {
  const { env = {}, input, signal, timeoutMs = 60_000, maxOutput = 1024 * 1024, token = "" } = options;
  signal?.throwIfAborted();
  let stdout = "";
  let stderr = "";
  let overflow = false;
  let child;
  const timeout = new AbortController();
  const timer = setTimeout(() => timeout.abort(new Error("Git took too long.")), timeoutMs);
  const stop = () => void child?.kill();
  timeout.signal.addEventListener("abort", stop, { once: true });
  signal?.addEventListener("abort", stop, { once: true });
  try {
    child = await host.spawn("git", {
      args: [...GIT_SETTINGS, ...args],
      cwd: directory,
      env: {
        GIT_TERMINAL_PROMPT: "0",
        GIT_ASKPASS: "",
        SSH_ASKPASS: "",
        GIT_CONFIG_NOSYSTEM: "1",
        // A path that never exists: git reads a missing global file as empty.
        GIT_CONFIG_GLOBAL: `${directory}/no-global-config`,
        GIT_CONFIG_COUNT: "0",
        GIT_DIR: null,
        GIT_WORK_TREE: null,
        ...env,
      },
      onStdout(chunk) {
        if (overflow) return;
        stdout += chunk;
        if (stdout.length > maxOutput) {
          overflow = true;
          stop();
        }
      },
      onStderr(chunk) {
        if (stderr.length < 65_536) stderr = `${stderr}${chunk}`.slice(0, 65_536);
      },
    });
    if (signal?.aborted || timeout.signal.aborted) stop();
    await child.end(input);
    const code = await child.exited;
    if (signal?.aborted) throw signal.reason ?? new Error("Diff loading was cancelled.");
    if (timeout.signal.aborted) throw timeout.signal.reason;
    return { code, stdout, stderr: scrub(stderr, token), overflow };
  } finally {
    clearTimeout(timer);
    timeout.signal.removeEventListener("abort", stop);
    signal?.removeEventListener("abort", stop);
  }
}

const inRepo = (args) => ["--git-dir=.", ...args];

async function openCache(host, cacheDirectory, signal) {
  if (typeof host?.spawn !== "function" || typeof host?.resolveDirectory !== "function") {
    throw new HostedDiffError("desktop-required", "Loading a diff from the hosted repository requires the Buzz desktop app.");
  }
  const directory = await host.resolveDirectory(cacheDirectory);
  const init = await runGit(host, directory, ["init", "--bare", "--quiet", "."], { signal });
  if (init.code !== 0) {
    throw new HostedDiffError("unavailable", "The review source cache could not be prepared.", init.stderr);
  }
  return directory;
}

function diffArgs(review) {
  // With no merge base the review is its head commit against that commit's
  // parent. `git show` is wrong here: a shallow head would look like a root
  // commit and show every file as added.
  const range = review.mergeBase ? `${review.mergeBase}..${review.commit}` : `${review.commit}^1..${review.commit}`;
  // Full object ids: an abbreviation's length depends on how many objects a repository holds.
  return inRepo(["diff", "--no-ext-diff", "--no-textconv", "--full-index", range, "--"]);
}

async function readDiff(host, directory, review, signal) {
  const result = await runGit(host, directory, diffArgs(review), { signal, timeoutMs: 30_000, maxOutput: MAX_DIFF });
  if (result.overflow) throw new HostedDiffError("too-large", "This diff is too large to show.");
  return result;
}

// Matched against git's words with the URL removed, so a path such as /401/ decides nothing.
const AUTH_REFUSED = /(?:HTTP|error:?) 40[13]\b|authentication failed|could not read (?:username|password)|terminal prompts disabled/i;
const NOT_ON_REMOTE = /not our ref|unadvertised object|couldn't find remote ref|no such remote ref|not a valid object|does not appear to be a git repository|repository .* not found|(?:HTTP|error:?) 404\b/i;
// Cloudflare Artifacts answered a want for a commit it lacks this way (2026-11-29).
const SERVER_ERROR = /(?:HTTP|error:?) 500\b|expected 'packfile'/i;
// Git's own words about this computer's disk; a line the host sent starts with "remote:".
const LOCAL_FAILURE = /^(?!remote:).*(?:no space left|unable to (?:write|create)|read-only file system)/im;
const without = (text, url) => text.split(url).join("[url]");

function groupPrefix(review, now) {
  return `${REF_ROOT}${String(now).padStart(13, "0")}-${review.id}/`;
}

// The token as configuration for one git process, bound to this one URL.
const authEnv = (url, token) => (token
  ? { GIT_CONFIG_COUNT: "1", GIT_CONFIG_KEY_0: `http.${url}.extraHeader`, GIT_CONFIG_VALUE_0: `Authorization: Bearer ${token}` }
  : {});

async function fetchFrom(host, directory, url, review, token, signal, now) {
  const group = groupPrefix(review, now);
  const refspecs = [`+${review.commit}:${group}head`];
  if (review.mergeBase) refspecs.push(`+${review.mergeBase}:${group}base`);
  return runGit(
    host,
    directory,
    inRepo(["fetch", "--quiet", "--no-tags", "--no-write-fetch-head", `--depth=${review.mergeBase ? 1 : 2}`, url, ...refspecs]),
    { env: authEnv(url, token), signal, timeoutMs: 5 * 60_000, token },
  );
}

async function tokenFor(access, url, refresh, signal) {
  if (typeof access !== "function") return "";
  const grant = await access(url, { refresh, signal });
  const token = typeof grant === "string" ? grant : grant?.token;
  return typeof token === "string" && TOKEN.test(token) ? token : "";
}

const shortRange = (review) => [review.mergeBase, review.commit].filter(Boolean).map((value) => value.slice(0, 12)).join(" → ");

async function fetchReview(host, directory, url, review, access, signal, now) {
  let token = "";
  if (url.startsWith("https://")) {
    token = await tokenFor(access, url, false, signal);
    if (!token) {
      return new HostedDiffError(
        "token-missing",
        "This computer has no read access to the hosted repository, so the diff was not loaded. Connect source access and load the diff again.",
      );
    }
  }
  let result = await fetchFrom(host, directory, url, review, token, signal, now);
  const words = () => without(result.stderr, url);
  if (result.code !== 0 && token && AUTH_REFUSED.test(words())) {
    // A token can expire between two loads: ask once for a fresh one.
    const fresh = await tokenFor(access, url, true, signal);
    if (fresh && fresh !== token) {
      token = fresh;
      result = await fetchFrom(host, directory, url, review, token, signal, now);
    }
  }
  if (result.code === 0) return null;
  if (AUTH_REFUSED.test(words())) {
    return new HostedDiffError(
      "token-refused",
      "The hosted repository refused the read token: it has expired or no longer grants access. Renew source access and load the diff again.",
      result.stderr,
    );
  }
  const missing = new HostedDiffError(
    "not-found",
    `The hosted repository does not have this review's commits (${shortRange(review)}). They may not have been pushed yet.`,
    result.stderr,
  );
  const unavailable = (message) => new HostedDiffError("unavailable", message, result.stderr);
  if (LOCAL_FAILURE.test(words())) return unavailable("The review source cache on this computer could not be written. Free some disk space and load the diff again.");
  if (NOT_ON_REMOTE.test(words())) return missing;
  // A host may answer a request for a commit it lacks with a bare server
  // error. Only for that answer: if the same token can still list the
  // repository, the repository is reachable and it is the commits that are missing.
  if (SERVER_ERROR.test(words())) {
    const listed = await runGit(host, directory, inRepo(["ls-remote", "--quiet", url, "HEAD"]), {
      env: authEnv(url, token), signal, timeoutMs: 60_000, token,
    });
    if (listed.code === 0) return missing;
  }
  return unavailable("The hosted repository could not be reached. Check the connection and load the diff again.");
}

async function listGroups(host, directory, signal) {
  const refs = await runGit(host, directory, inRepo(["for-each-ref", "--format=%(refname)", REF_ROOT]), { signal });
  const groups = new Map();
  if (refs.code !== 0) return groups;
  for (const ref of refs.stdout.split("\n")) {
    if (!ref.startsWith(REF_ROOT)) continue;
    const name = ref.slice(REF_ROOT.length).split("/")[0];
    groups.set(name, [...(groups.get(name) ?? []), ref]);
  }
  return new Map([...groups].sort(([left], [right]) => (left < right ? -1 : left > right ? 1 : 0)));
}

async function deleteRefs(host, directory, refs, signal) {
  if (!refs.length) return;
  await runGit(host, directory, inRepo(["update-ref", "--stdin"]), {
    input: `${refs.map((ref) => `delete ${ref}`).join("\n")}\n`,
    signal,
  });
}

async function usageBytes(host, directory, signal) {
  const result = await runGit(host, directory, inRepo(["count-objects", "-v"]), { signal });
  if (result.code !== 0) return 0;
  let kib = 0;
  for (const line of result.stdout.split("\n")) {
    const match = /^(size|size-pack|size-garbage): (\d+)$/.exec(line.trim());
    if (match) kib += Number(match[2]);
  }
  return kib * 1024;
}

const collect = (host, directory, signal) =>
  runGit(host, directory, inRepo(["gc", "--quiet", "--prune=now"]), { signal, timeoutMs: 10 * 60_000 });

/** Mark this review as the most recently used one and drop its older refs. */
async function touch(host, directory, review, now, signal) {
  const group = groupPrefix(review, now);
  const updates = [`update ${group}head ${review.commit}`];
  if (review.mergeBase) updates.push(`update ${group}base ${review.mergeBase}`);
  const suffix = `-${review.id}`;
  for (const [name, refs] of await listGroups(host, directory, signal)) {
    if (name.endsWith(suffix) && `${REF_ROOT}${name}/` !== group) updates.push(...refs.map((ref) => `delete ${ref}`));
  }
  await runGit(host, directory, inRepo(["update-ref", "--stdin"]), { input: `${updates.join("\n")}\n`, signal });
}

async function prune(host, directory, limits, signal) {
  const groups = [...(await listGroups(host, directory, signal))];
  let removed = 0;
  while (groups.length > Math.max(1, limits.maxReviews)) {
    await deleteRefs(host, directory, groups.shift()[1], signal);
    removed += 1;
  }
  let bytes = await usageBytes(host, directory, signal);
  if (removed || bytes > limits.maxBytes) {
    await collect(host, directory, signal);
    bytes = await usageBytes(host, directory, signal);
  }
  // The newest review is the one on screen: it stays even when it alone is over the bound.
  while (bytes > limits.maxBytes && groups.length > 1) {
    await deleteRefs(host, directory, groups.shift()[1], signal);
    removed += 1;
    await collect(host, directory, signal);
    bytes = await usageBytes(host, directory, signal);
  }
  return { bytes, reviews: groups.length, removed };
}

// One repository, one writer: loads and cleanups never interleave.
let tail = Promise.resolve();
function serial(task) {
  const next = tail.then(task, task);
  tail = next.then(() => undefined, () => undefined);
  return next;
}

/**
 * The unified diff of `review` (`{ id, commit, mergeBase? }`) from the first
 * clone URL that has it. `options.access(url, { refresh, signal })` returns
 * `{ token }` (or a token string) for an https URL, or nothing when this
 * computer has no access. Resolves to `{ diff, source, maintenance }`:
 * `source` is the URL that served the commits, or `null` when they were
 * already cached; `maintenance` settles when the cache is back within bounds.
 */
export function loadHostedDiff(host, review, options = {}) {
  const { cloneUrls, access, signal, cacheDirectory = REVIEW_CACHE_DIRECTORY, now = Date.now } = options;
  const limits = { ...REVIEW_CACHE_LIMITS, ...options.limits };
  return serial(async () => {
    signal?.throwIfAborted();
    if (!/^[0-9a-f]{64}$/.test(review?.id ?? "") || !COMMIT.test(review?.commit ?? "") || (review.mergeBase && !COMMIT.test(review.mergeBase))) {
      throw new HostedDiffError("not-found", "This review does not name a valid head commit and merge base.");
    }
    const urls = hostedCloneUrls(cloneUrls);
    if (!urls.length) {
      throw new HostedDiffError("no-source", "This review names no hosted repository to read its diff from.");
    }
    const directory = await openCache(host, cacheDirectory, signal);
    let source = null;
    let result = await readDiff(host, directory, review, signal);
    if (result.code !== 0) {
      let failure = null;
      let attempted = false;
      for (const url of urls) {
        const error = await fetchReview(host, directory, url, review, access, signal, now());
        attempted ||= error?.code !== "token-missing";
        if (!error) {
          source = url;
          break;
        }
        failure ??= error;
      }
      if (!source) {
        // A failed or interrupted fetch can leave a partial pack behind: collect it now.
        if (attempted) void serial(() => collect(host, directory)).catch(() => null);
        throw failure;
      }
      result = await readDiff(host, directory, review, signal);
      if (result.code !== 0) {
        throw new HostedDiffError(
          "not-found",
          review.mergeBase
            ? `The hosted repository did not return this review's commits (${shortRange(review)}).`
            : `This review names no merge base and its head ${review.commit.slice(0, 12)} has no parent on the hosted repository.`,
          result.stderr,
        );
      }
    }
    await touch(host, directory, review, now(), signal);
    const maintenance = serial(() => prune(host, directory, limits)).catch(() => null);
    return { diff: result.stdout, source, maintenance };
  });
}

/** What the cache holds now: `{ bytes, reviews }`. */
export function reviewCacheUsage(host, options = {}) {
  return serial(async () => {
    const directory = await openCache(host, options.cacheDirectory ?? REVIEW_CACHE_DIRECTORY, options.signal);
    return {
      bytes: await usageBytes(host, directory, options.signal),
      reviews: (await listGroups(host, directory, options.signal)).size,
    };
  });
}

/** Forget every cached review and release its objects. */
export function clearReviewCache(host, options = {}) {
  return serial(async () => {
    const directory = await openCache(host, options.cacheDirectory ?? REVIEW_CACHE_DIRECTORY, options.signal);
    const groups = await listGroups(host, directory, options.signal);
    await deleteRefs(host, directory, [...groups.values()].flat(), options.signal);
    await collect(host, directory, options.signal);
    return { bytes: await usageBytes(host, directory, options.signal), reviews: 0, removed: groups.size };
  });
}

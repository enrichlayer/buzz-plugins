// Which way Reviews can read GitLab on this device, known once and shared by every surface: the GitLab CLI when it is
// installed and signed in, else the token saved here; and whether the desktop review helper is installed (it alone
// posts). glab is asked once (`glab api user`, no project data), again only after ten minutes or a refusal, never per
// card. The last answer is kept in localStorage so a card is drawn right in its first frame.
import { gitlabUser, glabTransport, isGitLabRefusal, tokenTransport, type GitLabReason, type GitLabTransport } from "./gitlab";
import { spawns, type ReviewHost } from "./host";
import { isPlainObject } from "./standard/json";
import { readStored, readStoredJson, removeStored, writeStored } from "./standard/storage";

/** The token saved for Reviews, unencrypted in this device's app storage (Buzz's WebView localStorage). */
export const GITLAB_TOKEN_STORAGE = "enrichlayer.review.gitlab-token.v1";
/** The last probe's answer (no token, no project data), for the first frame. */
export const GITLAB_ACCESS_STORAGE = "enrichlayer.review.gitlab-access.v1";
const RECHECK_MS = 10 * 60 * 1000;

/** The GitLab CLI on this device: not asked yet, being asked, signed in as `user`, or why it cannot read. */
export type GlabState =
  | Readonly<{ state: "unknown" | "checking" }>
  | Readonly<{ state: "ready"; user: string }>
  | Readonly<{ state: "signed-out" | "missing" | "desktop-only" | "unreachable" }>;
/** Whether the desktop review helper (enrichlayer-review-provider) can be started here. */
export type HelperState = "unknown" | "present" | "absent";
/** What is known, and whether a check is running (the last answer stays meanwhile, so nothing flickers). */
export type GitLabAccess = Readonly<{ glab: GlabState; token: boolean; helper: HelperState; checking?: boolean }>;

/** The reader a GitLab merge request is read with: the CLI when it is signed in, else the saved token. */
export function readerKind(access: GitLabAccess): "glab" | "token" | undefined {
  if (access.glab.state === "ready") return "glab";
  return access.token ? "token" : undefined;
}

/**
 * What a GitLab merge request card offers: Review changes when something can load it (or may, while the first check
 * runs with nothing cached), Connect GitLab when nothing can, and nothing beyond the link where Buzz runs no
 * processes or requests (web).
 */
export function cardAction(access: GitLabAccess): "review" | "connect" | "link" {
  if (access.token || access.glab.state === "ready" || access.helper === "present") return "review";
  if (access.glab.state === "desktop-only") return "link";
  if (access.glab.state === "unknown" || access.glab.state === "checking" || access.glab.state === "unreachable" || access.helper === "unknown") return "review";
  return "connect";
}

const GLAB_STATES = ["signed-out", "missing", "desktop-only", "unreachable"] as const;
function cachedGlab(): GlabState {
  const saved = readStoredJson(GITLAB_ACCESS_STORAGE);
  if (!isPlainObject(saved)) return { state: "unknown" };
  if (saved.glab === "ready" && typeof saved.user === "string") return { state: "ready", user: saved.user };
  const state = GLAB_STATES.find(s => s === saved.glab);
  return state === undefined ? { state: "unknown" } : { state };
}
function cachedHelper(): HelperState {
  const saved = readStoredJson(GITLAB_ACCESS_STORAGE);
  return isPlainObject(saved) && (saved.helper === "present" || saved.helper === "absent") ? saved.helper : "unknown";
}

/** The reason a refused glab call gives the CLI's state. */
function glabStateFor(reason: GitLabReason): GlabState | undefined {
  if (reason === "signed-out" || reason === "missing" || reason === "desktop-only") return { state: reason };
  if (reason === "network" || reason === "server" || reason === "rate-limited") return { state: "unreachable" };
  return undefined;
}

export type GitLabAccessStore = ReturnType<typeof createGitLabAccess>;

export function createGitLabAccess(host: () => ReviewHost | undefined) {
  const savedToken = () => readStored(GITLAB_TOKEN_STORAGE) ?? "";
  let access: GitLabAccess = { glab: cachedGlab(), token: !!savedToken(), helper: cachedHelper(), checking: false };
  let checkedAt: number | undefined;
  let running: Promise<GitLabAccess> | undefined;
  const listeners = new Set<() => void>();
  function set(next: Partial<GitLabAccess>) {
    access = { ...access, ...next };
    const glab = access.glab.state;
    writeStored(GITLAB_ACCESS_STORAGE, JSON.stringify({ glab: glab === "checking" || glab === "unknown" ? undefined : glab,
      user: access.glab.state === "ready" ? access.glab.user : undefined, helper: access.helper }));
    for (const notify of listeners) notify();
  }

  async function probeHelper(current: ReviewHost | undefined): Promise<HelperState> {
    if (!spawns(current)) return "absent";
    try {
      // Started only to see that it exists: a read without a viewer is refused before any network or file write.
      const child = await current.spawn("review-provider", { args: [] });
      await child.end(JSON.stringify({ action: "read" })).catch(() => {});
      void child.exited.catch(() => {});
      return "present";
    } catch {
      return "absent";
    }
  }
  async function probe(): Promise<GitLabAccess> {
    const current = host();
    const glab: GlabState = await gitlabUser(glabTransport(current)).then(
      (user): GlabState => ({ state: "ready", user: user.username }),
      (cause: unknown): GlabState => (isGitLabRefusal(cause) ? glabStateFor(cause.reason) : undefined) ?? { state: "unreachable" });
    const helper = glab.state === "desktop-only" ? "absent" : await probeHelper(current);
    checkedAt = Date.now();
    set({ glab, helper, token: !!savedToken(), checking: false });
    return access;
  }

  return {
    snapshot: () => access,
    subscribe(listener: () => void) { listeners.add(listener); return () => { listeners.delete(listener); }; },
    /** The current answer once any check in progress ends; asks again when the last answer is ten minutes old. */
    ready(): Promise<GitLabAccess> {
      if (running) return running;
      if (checkedAt !== undefined && Date.now() - checkedAt < RECHECK_MS) return Promise.resolve(access);
      set(access.glab.state === "unknown" ? { glab: { state: "checking" }, checking: true } : { checking: true });
      running = probe().finally(() => { running = undefined; });
      return running;
    },
    /** Asks again at the next ready(): after a refusal that may mean the CLI's sign-in changed. */
    forget() { checkedAt = undefined; },
    /** Records what a refused glab read showed about the CLI. */
    glabRefused(reason: GitLabReason) {
      const state = glabStateFor(reason);
      if (state) set({ glab: state });
    },
    /** The reader to use now, if any. */
    reader(): GitLabTransport | undefined {
      const kind = readerKind(access);
      if (kind === "glab") return glabTransport(host());
      const token = savedToken();
      return kind === "token" && token ? tokenTransport(host(), token) : undefined;
    },
    /** The saved token's reader, if one is saved. */
    tokenReader(): GitLabTransport | undefined {
      const token = savedToken();
      return token ? tokenTransport(host(), token) : undefined;
    },
    /** Checks `token` with gitlab.com (GET /user) and saves it only if GitLab accepts it; returns its account. */
    async saveToken(token: string) {
      const value = token.trim();
      const user = await gitlabUser(tokenTransport(host(), value));
      if (!writeStored(GITLAB_TOKEN_STORAGE, value)) throw new Error("Reviews could not save the token on this device.");
      set({ token: true });
      return user;
    },
    removeToken() {
      removeStored(GITLAB_TOKEN_STORAGE);
      set({ token: !!savedToken() });
    },
  };
}

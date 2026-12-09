// The Reviews page's GitLab section: which way Reviews reads GitLab and the token form (add, replace, remove),
// modelled on Linear's key form; it names the plugin plainly because it asks for a secret (block/buzz-plugins
// VERIFICATION.md:26). This section is the one place to connect: a merge request card never asks for it, and only the
// panel's Connect GitLab, after GitLab refused the sign-in or token in use, opens the page here.
import type { ChangeEvent, FormEvent } from "react";
import type { GitLabAccess } from "./gitlab-access";
import { navigation } from "./host";
import type { ReviewRuntime } from "./runtime";
import { errorText } from "./standard/errors";
import type { PluginUi } from "./standard/host";
import { fieldOf } from "./standard/json";

/** The Reviews page's route to its GitLab section. */
export const CONNECT_ROUTE = { connect: "gitlab" } as const;
export const isConnectRoute = (params: unknown) =>
  typeof params === "object" && params !== null && "connect" in params && params.connect === CONNECT_ROUTE.connect;
const TOKEN_FIELD = "enrichlayer-review-gitlab-token";

/** One sentence on which way Reviews reads GitLab now. */
export function connectionText(access: GitLabAccess) {
  const { glab, token } = access;
  if (glab.state === "ready") return "Reviews reads GitLab through the GitLab CLI on this computer, signed in as @" + glab.user + "." +
    (token === "saved" ? " The token saved here is used only when the GitLab CLI is signed out." :
      token === "rejected" ? " GitLab did not accept the token saved here: replace or remove it below." : "");
  if (glab.state === "desktop-only") return "Reviews reads GitLab only in Buzz desktop.";
  if (token === "saved") return "Reviews reads GitLab with the token saved on this device." +
    (glab.state === "signed-out" ? " The GitLab CLI is installed but not signed in." : "");
  if (token === "rejected") return "GitLab did not accept the token saved here. Replace it below, or sign in to the GitLab CLI (`glab auth login`).";
  if (glab.state === "unknown" || glab.state === "checking") return "Checking for the GitLab CLI on this computer…";
  return "Not connected. " + (glab.state === "signed-out" ? "The GitLab CLI is installed but not signed in: run `glab auth login`, or add a token below."
    : glab.state === "missing" ? "Install the GitLab CLI and run `glab auth login`, or add a token below."
    : "The GitLab CLI could not reach gitlab.com. Check your connection, or add a token below.");
}

export function createGitLabConnection(rt: ReviewRuntime) {
  const { ctx, React, h, gitlab, ReviewButton } = rt;
  const { useEffect, useState, useSyncExternalStore } = React;

  /** Buzz's own controls, when this Buzz offers them. */
  const reflected = fieldOf(ctx.reflect?.get?.("ui"), "Input");
  // Untyped boundary: Buzz's ui service (contract.ts:126); only its Input is used here, checked to be a component.
  const ui = typeof reflected === "function" ? { Input: reflected as PluginUi["Input"] } : undefined;
  type TokenInputProps = Readonly<{ value: string; disabled: boolean; onValue(value: string): void }>;
  /** The token field: Buzz's Input, or a plain password field on a Buzz without ui. */
  function TokenInput({ value, disabled, onValue }: TokenInputProps) {
    const common = { id: TOKEN_FIELD, type: "password" as const, value, placeholder: "glpat-…", disabled };
    return ui?.Input ? h(ui.Input, { ...common, onValueChange: onValue })
      : h("input", { ...common, autoComplete: "off", spellCheck: false, className: "el-gitlab-input",
        onChange: (event: ChangeEvent<HTMLInputElement>) => onValue(event.target.value) });
  }

  /** Where Reviews can read GitLab, checked once when first drawn (gitlab-access.ts caches it). */
  function useGitLabAccess(): GitLabAccess {
    const access = useSyncExternalStore(gitlab.subscribe, gitlab.snapshot, gitlab.snapshot);
    useEffect(() => { void gitlab.ready(); }, []);
    return access;
  }

  /** Opens the Reviews page at its GitLab section. */
  async function openGitLabSection() {
    await navigation(ctx)?.open?.({ version: 1, kind: "plugin", pluginId: "enrichlayer.review", pageId: "reviews", params: { ...CONNECT_ROUTE } })
      .catch(() => undefined);
  }

  function GitLabConnection({ focus }: Readonly<{ focus?: boolean }>) {
    rt.useReviewStyles();
    const access = useGitLabAccess();
    const [editing, setEditing] = useState(false);
    const [draft, setDraft] = useState("");
    const [error, setError] = useState("");
    const [saved, setSaved] = useState("");
    const [busy, setBusy] = useState(false);
    const formShown = access.token === "none" || editing;
    useEffect(() => {
      if (focus && formShown) document.getElementById(TOKEN_FIELD)?.focus();
    }, [focus, formShown]);
    async function save(event: FormEvent<HTMLFormElement>) {
      event.preventDefault();
      if (busy || !draft.trim()) return;
      setBusy(true);
      setError("");
      setSaved("");
      try {
        const user = await gitlab.saveToken(draft);
        setDraft("");
        setEditing(false);
        setSaved("Saved. GitLab knows this token as @" + user.username + ".");
      } catch (cause) {
        // A refusal's text never holds the token or GitLab's answer (gitlab.ts).
        setError(errorText(cause).replace(/^GitLab did not accept the token saved for Reviews\..*$/, "GitLab did not accept this token. Check it and try again.") + " The token was not saved.");
      } finally {
        setBusy(false);
      }
    }
    const checking = access.checking === true;
    return h("div", { className: "el-gitlab-connection" },
      h("p", { role: "status" }, connectionText(access)),
      h("p", { className: "el-gitlab-note" }, access.helper === "present"
        ? "The desktop review helper is installed on this computer: it posts comments and resolutions to GitLab."
        : "Merge requests open read-only here. Commenting and resolving from Buzz need the desktop review helper."),
      access.glab.state !== "desktop-only" && h("div", { className: "el-gitlab-actions" },
        h(ReviewButton, { size: "sm", variant: "subtle", disabled: checking, onClick: () => { gitlab.forget(); void gitlab.ready(); } },
          checking ? "Checking…" : "Check again")),
      access.token !== "none" && !editing && h("div", { className: "el-gitlab-actions" },
        h("span", null, access.token === "rejected" ? "GitLab did not accept the token saved for Reviews on this device." : "A GitLab token for Reviews is saved on this device."),
        h(ReviewButton, { size: "sm", variant: "subtle", onClick: () => { setSaved(""); setEditing(true); } }, "Replace token"),
        h(ReviewButton, { size: "sm", variant: "subtle", onClick: () => { setSaved(""); gitlab.removeToken(); } }, "Remove token")),
      formShown && access.glab.state !== "desktop-only" && h("form", { className: "el-gitlab-form", onSubmit: save },
        h("label", { htmlFor: TOKEN_FIELD }, "GitLab personal access token for Reviews"),
        h("div", { className: "el-gitlab-actions" },
          h(TokenInput, { value: draft, disabled: busy, onValue: setDraft }),
          h(ReviewButton, { type: "submit", size: "sm", variant: "prominent", disabled: busy || !draft.trim() }, busy ? "Checking…" : "Save token"),
          editing && h(ReviewButton, { size: "sm", variant: "ghost", disabled: busy, onClick: () => { setEditing(false); setDraft(""); setError(""); } }, "Cancel")),
        h("p", { className: "el-gitlab-note" },
          "Create one on gitlab.com under Preferences › Access tokens with only the read_api scope. Reviews checks it with gitlab.com, " +
          "keeps it unencrypted in this device's app storage, and sends it only to gitlab.com. It is used only when the GitLab CLI is not signed in."),
        error && h("p", { role: "alert" }, error)),
      saved && h("p", { role: "status" }, saved));
  }

  /** The page's titled section, open at once; `focus` (Connect GitLab) scrolls to it and focuses the token field. */
  function GitLabSection({ focus }: Readonly<{ focus?: boolean }>) {
    const ref = React.useRef<HTMLElement>(null);
    useEffect(() => { if (focus) ref.current?.scrollIntoView?.({ block: "start" }); }, [focus]);
    return h("section", { ref, id: "enrichlayer-review-gitlab", className: "el-gitlab-section", "aria-labelledby": "enrichlayer-review-gitlab-title" },
      h("h2", { id: "enrichlayer-review-gitlab-title", "data-el-section-title": "" }, "GitLab connection"),
      h(GitLabConnection, { focus }));
  }

  return { GitLabConnection, GitLabSection, useGitLabAccess, openGitLabSection };
}
export type GitLabConnectionViews = ReturnType<typeof createGitLabConnection>;

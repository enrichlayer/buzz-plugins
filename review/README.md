# Reviews

Sent GitLab review and pipeline links use Buzz’s small card. Reviews show title, state, CI and available approvals. Pipelines show result, duration, branch and the blocking stage when available. GitHub pull requests use public metadata or the configured helper for a private title. The original link stays available when metadata cannot be read.

## What it does

Reviews lets a team review code changes in Buzz. A review is a signed review root (a NIP-34 kind 1618 event) in a
review channel. The plugin lists a channel's reviews, shows a review's diff, and lets you comment on lines, discuss,
and approve or request changes on the review's head. Comments and verdicts are ordinary signed Buzz messages in the
review's channel, so the channel's members see them.

It also shows a review's visual evidence (captured frames that reviewers accept or reject), bundles of related
reviews with one verdict for all of them, and CI and merge status that a trusted review service reports. It shows a
GitLab merge request linked in a channel or a DM with your own GitLab access (the GitLab CLI on your computer, or a token you
save), read-only. With the desktop review helper it also shows a linked GitHub pull request, and posts comments and
resolutions to either.

It shows the recorded review of a jj change: what `el-git factory change review` stored for one change of a Factory
workspace (verdict, findings, checks and diff identity), and the list of a workspace's reviewed changes. This replaces
the hosted Workbench's change pages. A verdict counts only for the diff it reviewed: when the diff has changed since,
the page says the verdict does not cover the current one.

Repository links such as `https://github.com/owner/project` open a summary with the owner, description, stars, language and default branch. Reviews reads these fields through `gh repo view` on desktop or from the public GitHub API. The GitHub plugin’s **Open GitHub links in Buzz** setting still controls repository links when that plugin is active.

## How to use it

Open the **Reviews** page and choose a review channel. Reviews requested from you and reviews you wrote are listed
apart. Select one to open it.

- **Artifacts** marks reviews with a hosted clone. Open **Inspect change** to load the hosted diff automatically.
  The source label shows **Artifacts** and the revision. You can also choose a local Git or JJ checkout and **Load diff**.
- Above the thread reply field, select a lone review directly or expand **Reviews (n)** for several. The list shows repository names, request numbers and available titles. Tab moves through the choices and Escape returns to the disclosure.
- For a GitHub pull request or GitLab merge request linked in a message or a reply in a channel, a DM or a group DM
  (as a plain URL, `<url>` or `[text](url)`), choose **Review changes** on its preview. The panel opens only a link
  the message shows now, in that conversation and thread, and otherwise says why. Nothing is asked of GitLab or GitHub
  for a link that fails this check. A GitLab merge request is read with your own access: the GitLab CLI (`glab`) when
  it is installed and signed in to gitlab.com, otherwise the GitLab token saved on the Reviews page. The panel says
  which one it used and that it is read-only. The desktop review helper, when installed, still reads GitLab first and
  is the only way to post; it alone reads GitHub pull requests.
- Reopening a merge request or pull request you already opened in this Buzz session shows it at once, as you last saw
  it, while the panel checks for anything new: at the same revision only its discussions are read again, and a new
  revision replaces the copy and says so. When GitLab cannot be reached the copy stays, marked as loaded before. The
  copy is kept in memory only (the last eight) and is read again after Buzz restarts.
- **Review changes** appears only once something can read the link: for GitLab the GitLab CLI signed in, a token
  GitLab has not rejected, or the helper; for GitHub the helper. Otherwise, while the first check runs, on the web,
  and after GitLab rejects the saved token, the preview is a plain link card (its label and reference) that opens the
  site. It never asks you to set anything up: connect GitLab in the **GitLab connection** section of the Reviews page.
  Hovering or focusing a preview card reveals an **×** button to dismiss it (removing it for everyone when Buzz allows,
  or hiding it on this device). In Buzz 1.0.16 and later the card is Buzz's own small link card: the site's mark, the
  short name the link reads as in the message (`group/project!12`) over its kind, **Review changes** at its end (it
  reads **Review** there, to leave the name room) and Buzz's ×, so it has the size of Buzz's web page cards and nothing in it is cut off.
- Use **+** beside a line to comment on it. **Reply**, **Resolve** and **Reopen** act on a discussion.
- As a requested reviewer or the repository owner, write a summary and choose **Approve this head** or
  **Request changes**.
- **Request a review** queues a request for a review worker to turn into a review root. **Open by event ID** opens a
  review that is not listed.
- **Open a change record** takes a Workbench change link, `workspace ID/change ID`, or a workspace ID for its list.
  Reviews are recorded per workspace, so a link that names only the change asks for the workspace. Other plugins link
  here with `buzz://plugin?id=enrichlayer.review&page=reviews&route.workspace=<workspace ID>&route.change=<change ID>`;
  without `route.change` it opens the workspace's list. Records are read only on desktop, by the review helper
  (set up as `docs/review-providers.md` in the plugins' repository says). The page says when the helper is missing or
  out of date, when Vault access is needed and when the service can't be reached. Records are kept in memory only, and
  a failed refresh leaves the last one, dated.

When Buzz can show a review's discussion thread, the review opens in that thread. In a thread, the card above the
composer shows the reviews in it, and **Inspect change** or **Visual evidence** opens the review beside the thread.

## Settings

The Reviews page's **GitLab connection** section, first on the page, says how Reviews reads GitLab on this device:
through the GitLab CLI (and the account it is signed in as), with the saved token, or not connected (and why: glab
missing, signed out or unreachable). It adds, replaces and removes the GitLab personal access token for Reviews.
Create the token on gitlab.com under Preferences › Access tokens with only the `read_api` scope. Reviews checks it with
gitlab.com before saving it. **Check again** asks the GitLab CLI again (otherwise it is asked once, then after ten
minutes or a refusal); when the token is what Reviews reads with, each check also asks gitlab.com whose it is
(`GET /user`). When GitLab rejects the saved token, the section says so; replace or remove it there. The
review panel's **Connect GitLab**, shown after GitLab refuses the sign-in or token in use, opens this section.

## Access it asks for

The manifest asks for host access to the desktop app:

- `files`: to open the local checkout you name, read only.
- `processes`: `git` and `jj` read a local checkout's diff, and never fetch, move refs, merge or publish;
  `enrichlayer-review-provider`, the optional desktop review helper, reads hosted diffs and linked GitLab and GitHub
  reviews, posts the comments you send, and reads recorded change reviews (`GET` only, with access it gets from Vault
  and never passes to the plugin); `glab`, the GitLab CLI, always as `glab api --hostname gitlab.com --method
  GET <path>`, reads the account it is signed in as and a linked merge request, its changes and its discussions.
  Reviews never reads glab's configuration or token.
- `networkOrigins`: `https://gitlab.com`, to read the same with your GitLab token when the GitLab CLI is not signed
  in. Only `GET` requests, to `https://gitlab.com/api/v4/`.

- The repository panel can run `gh repo view` for repository metadata. Its public fallback reads `https://api.github.com/repos/{owner}/{repo}` with GET.

It uses these Buzz services (`inject` in `src/index.ts`):

- `react`: to draw the page, the panels and the cards.
- `pages`: to add the Reviews page.
- `relay`: to read review roots, discussions, verdicts and status, and to queue the signed messages you send.
- `host`: to run `git`, `jj`, `glab` and the review helper, to read GitLab with your token, and to find a local
  checkout.
- `panels`: to show a review or a linked provider review beside its thread, and the requested-reviews feed that Deck
  shows.
- `navigation`: to open a review's thread or a bundle member, and the Reviews page's GitLab section from the review
  panel's **Connect GitLab**.
- `conversation`: to show review activity beside a thread's messages, the review card above the composer, the
  review in Buzz's thread workspace, and visual feedback messages as a short summary.

## What it stores and shares

On this device, in localStorage:

- `enrichlayer.review.checkouts.v1`: the local checkout you last used for each repository (the last 50).
- `enrichlayer.review.viewed.v1`: the files you marked viewed in each diff (the last 50 diffs).
- `enrichlayer.review.diff-layout.v1`: whether the diff is unified or split.
- `enrichlayer.review.navigation.v1.` followed by the community and you: the channel and review you last opened.
- `review-pass:` followed by a hash of you and a provider review's address: the files you had seen when you chose
  **Remember this review pass**.
- `enrichlayer.review.gitlab-token.v1`: the GitLab personal access token you saved on the Reviews page, unencrypted
  in Buzz's app storage (WebView localStorage) on this device until you remove it. It is sent only to
  `https://gitlab.com`, in the `PRIVATE-TOKEN` header of `GET` requests to its API, and never in a URL, a log, an
  error message or a Buzz message or event.
- `enrichlayer.review.gitlab-access.v1`: whether the GitLab CLI was signed in (and as whom), the review helper
  installed and the saved token rejected by GitLab when last checked, so a merge request card is drawn right at once.
  No token.
- `enrichlayer.plugin-version:enrichlayer.review`: the running version, which EL Hub reads.

It reads `enrichlayer.review.service-keys.dev.v1` when it is set: a development override of the trusted review
service keys. The page then says that development keys are in use.

It sends signed Buzz messages to the review's channel: comments, replies, resolutions, verdicts, reviewer and merge
requests, review requests, a review's discussion thread, visual feedback and links to provider reviews. The relay
keeps them as it keeps other messages. A linked GitLab merge request is read from gitlab.com with the GitLab CLI
or your token: nothing is posted, and nothing read is sent anywhere. When you use the review helper, it reads hosted diffs and linked reviews from
the services it is set up for, and posts to GitLab or GitHub only the comments and resolutions you send there.

## Development

`src/` is the source and `plugin.js` is built from it; never edit `plugin.js` by hand. From the root of this
repository:

- `npm run build` builds `plugin.js`.
- `npm run typecheck` checks the types, of the tests in `test/` too.
- `npm test -- review` runs the tests in `test/`, which exercise the built `plugin.js`.
- `npm run sync:check` checks the build, the version stamp and that this folder stands on its own.

`npm run export -- review <dir>` writes this folder as a repository of its own, which builds the same `plugin.js`.

## Standard files

`src/standard/` is a copy of the repository's standard (`shared/standard/`), written by `npm run sync`: edit the
source there, never the copy. This plugin carries the core files and the optional `buzz-components`,
`linear-link-urls`, `link-marks` and `short-links` modules (the last three for the short name and mark on a merge
request card), listed in `src/standard.json`.

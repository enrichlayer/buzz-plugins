# Reviews

## What it does

Reviews lets a team review code changes in Buzz. A review is a signed review root (a NIP-34 kind 1618 event) in a
review channel. The plugin lists a channel's reviews, shows a review's diff, and lets you comment on lines, discuss,
and approve or request changes on the review's head. Comments and verdicts are ordinary signed Buzz messages in the
review's channel, so the channel's members see them.

It also shows a review's visual evidence (captured frames that reviewers accept or reject), bundles of related
reviews with one verdict for all of them, and CI and merge status that a trusted review service reports. With the
desktop review helper it can show a GitLab merge request or GitHub pull request linked in a channel, and post
comments to it.

## How to use it

Open the **Reviews** page and choose a review channel. Reviews requested from you and reviews you wrote are listed
apart. Select one to open it.

- **Artifacts** marks reviews with a hosted clone. Open **Inspect change** to load the hosted diff automatically.
  The source label shows **Artifacts** and the revision. You can also choose a local Git or JJ checkout and **Load diff**.
- For a GitHub pull request or GitLab merge request linked in a channel message or a reply (as a plain URL, `<url>` or
  `[text](url)`), choose **Review changes** on its preview. The panel opens only a link the message shows now, in
  that channel and thread, and otherwise says why. The desktop review helper checks your account and repository
  access.
- Use **+** beside a line to comment on it. **Reply**, **Resolve** and **Reopen** act on a discussion.
- As a requested reviewer or the repository owner, write a summary and choose **Approve this head** or
  **Request changes**.
- **Request a review** queues a request for a review worker to turn into a review root. **Open by event ID** opens a
  review that is not listed.

When Buzz can show a review's discussion thread, the review opens in that thread. In a thread, the card above the
composer shows the reviews in it, and **Inspect change** or **Visual evidence** opens the review beside the thread.

## Settings

None.

## Access it asks for

The manifest asks for host access to the desktop app:

- `files`: to open the local checkout you name, read only.
- `processes`: `git` and `jj` read a local checkout's diff, and never fetch, move refs, merge or publish;
  `enrichlayer-review-provider`, the optional desktop review helper, reads hosted diffs and linked GitLab and GitHub
  reviews and posts the comments you send.

It uses these Buzz services (`inject` in `src/index.ts`):

- `react`: to draw the page, the panels and the cards.
- `pages`: to add the Reviews page.
- `relay`: to read review roots, discussions, verdicts and status, and to queue the signed messages you send.
- `host`: to run `git`, `jj` and the review helper and to find a local checkout.
- `panels`: to show a review or a linked provider review beside its thread, and the requested-reviews feed that Deck
  shows.
- `navigation`: to open a review's thread or a bundle member.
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
- `enrichlayer.plugin-version:enrichlayer.review`: the running version, which EL Hub reads.

It reads `enrichlayer.review.service-keys.dev.v1` when it is set: a development override of the trusted review
service keys. The page then says that development keys are in use.

It sends signed Buzz messages to the review's channel: comments, replies, resolutions, verdicts, reviewer and merge
requests, review requests, a review's discussion thread, visual feedback and links to provider reviews. The relay
keeps them as it keeps other messages. When you use the review helper, it reads hosted diffs and linked reviews from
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
source there, never the copy. This plugin carries the core files and the optional `buzz-components` module, listed
in `src/standard.json`.

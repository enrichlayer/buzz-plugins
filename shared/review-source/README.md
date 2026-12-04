# Hosted review source

`index.js` loads a review's diff from the repository its signed root names, with
no local checkout. It fetches only the review's head and merge base,
each without history, into one bare repository the plugin owns, and diffs them
with the `git` process the Reviews manifest already declares.

```js
const { diff, source, maintenance } = await loadHostedDiff(ctx.host, review, {
  cloneUrls,                      // the root's `clone` tags: https:// or file://
  access: async (url, { refresh }) => ({ token }), // omit for file://
});
```

- **Token.** `access` supplies a short-lived read token for an https URL. It is
  held in memory, bound to that one URL, and given to one git process through
  its environment. It is never an argument, never written to the repository
  configuration and never stored. `refresh: true` is asked once after a refusal.
- **Clone URLs are untrusted.** They are written by whoever opened the review.
  `canonicalCloneUrl` refuses any spelling git and a URL parser could read as
  different hosts, and `access` is always called with the exact URL git gets.
  An `access` function must still release a token only for a host it issued
  one for. Redirects are not followed.
- **Failures** are a `HostedDiffError` with a `code`: `token-missing` (this
  computer has no access), `token-refused` (expired or revoked), `not-found`
  (the host does not have the commits), `no-source`, `too-large`,
  `unavailable`, `desktop-required`. None of them is an empty diff.
- **Cache.** `~/.cache/enrichlayer/buzz-review-source`, at most 12 reviews and
  2 GiB (`REVIEW_CACHE_LIMITS`). Older reviews are evicted and their objects
  deleted after each load; `clearReviewCache` empties it and `reviewCacheUsage`
  reports it. The bound is enforced after each load, so one review larger than
  the bound stays until the next one. Loads are serialized within one Buzz
  window; two windows loading at once can disturb each other's fetch.
- **Same bytes everywhere.** Git runs without the reviewer's system and global
  configuration and prints full object ids, so two reviewers get the same diff
  and the same verdict identity as a local checkout.

Measured against Tools on Cloudflare Artifacts on 2026-11-29: a first load took
about 9 seconds and 55 MiB; a repeat load 0.14 seconds with no network. Artifacts
answers a request for a commit it does not have with HTTP 500, which is why a
failed fetch is followed by a listing before it is called unreachable.

`node-host.mjs` is test support: the same host calls backed by real processes.
The tests in `../review-source.test.mjs` run real git against a fixture
repository over `file://` and over smart HTTP that demands the token.

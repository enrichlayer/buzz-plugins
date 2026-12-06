# el-unfurl

## What it does

el-unfurl adds optional link previews to Buzz Desktop 1.0.11 and later. A public X or Twitter post link gets a card
with the post's author, text and up to four small photos or video thumbnails. Media flagged sensitive is skipped.

Any other public https link gets a card with the page's title, description and image. Links that look one-time or
signed (sign-in, magic-link, password-reset, verify or confirm, unsubscribe and invite links, and links with a token,
code, key, signature, session or cloud-storage signature in the query), and links that redirect to one, get no card,
so no viewer's client opens them. The source row always shows the link's real host after the page's own site name; a
long host is cut from its start so its domain stays visible. Common sites (X, YouTube, GitHub, Stack Overflow,
Wikipedia and others) use icons built into the plugin and are never asked for one. Details are in
[el-unfurl page cards](../README.md#el-unfurl-page-cards).

## How to use it

In [EL Hub](../README.md#install-el-hub), choose **Optional → el-unfurl → Install**. To install directly from Git,
use this repository, branch `main`, folder `unfurl`. Review the three HTTPS origins and the public page and image
reads, and select **Install plugin**. Each viewer enables the plugin individually.

Already using a local copy? The plugin ID is still `enrichlayer.unfurl`. Follow
[Switch an existing installation to public main](../README.md#switch-an-existing-installation-to-public-main).

Cards appear below messages with links. Click the card or press Enter while it has focus to open the original link
for the full post, photos or video. Unavailable posts keep their ordinary link. Use angle brackets around a URL to
suppress a preview in Buzz.

## Settings

None.

## Access it asks for

`manifest.json` asks for:

- `https://publish.x.com`: a post's author and text, by its post ID.
- `https://cdn.syndication.twimg.com`: the metadata of a post's photos and videos.
- `https://pbs.twimg.com`: the small photos and video thumbnails a post card shows.
- `publicPages`: to read a public page's title, description, image and icon. Buzz fetches the page without cookies.
- `publicImages`: to read a page's image and its site's icon.

The plugin uses these Buzz services (`inject` in `src/index.ts`):

- `react`: to draw the cards.
- `conversation`: to register the cards as link previews.
- `host`: to make the requests above.

## What it stores and shares

When Buzz displays a post link, this device asks X for the post by its ID; X sees your IP address and the requested
IDs. Opening a conversation with any other public link makes Buzz fetch that page's title and image from the site,
without cookies; the site sees your IP address. Preview content is not part of Buzz's messages or search, and nothing
is sent anywhere else.

It stays on this device, even after the message is deleted:

- `enrichlayer.unfurl.posts.v1` and `enrichlayer.unfurl.pages.v1` in Buzz's local storage: post and page text, up to
  200 entries each, for up to 30 days after they were last checked.
- `enrichlayer.unfurl.icons.v1` in local storage: site icons per host, up to 500 hosts and 5 MB, kept until they are
  the least recently viewed.
- `enrichlayer.unfurl.media.v1` in the Cache API: image bytes, 100 MB in total, the least recently viewed images
  removed first as new ones arrive.
- `enrichlayer.plugin-version:enrichlayer.unfurl` in local storage: the plugin's version, recorded at start, which
  EL Hub reads.

## Development

`src/` is the source and `plugin.js` is built from it; never edit `plugin.js` by hand. From the root of this
repository:

- `npm run build` builds `plugin.js`.
- `npm run typecheck` checks the types.
- `node --test unfurl/*.test.mjs` runs the tests.
- `npm run sync:check` checks the build, the version stamp and that this folder stands on its own.

`npm run export -- unfurl <dir>` writes this folder as a repository of its own, which builds the same `plugin.js`.

## Standard files

`src/standard/` is a copy of the repository's standard (`shared/standard/`), written by `npm run sync`: edit the
source there, never the copy. This plugin carries the core files only; it has no `src/standard.json`, so it carries
no optional modules.

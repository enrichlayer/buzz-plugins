# el-unfurl

## What it does

el-unfurl adds optional link previews to Buzz Desktop 1.0.11 and later. A public X or Twitter post link gets a card
with the post's author, text and up to four small photos or video thumbnails. Media flagged sensitive is skipped.

A YouTube video (a watch, youtu.be, Shorts, live or embed link) gets a card with its thumbnail under a play mark and its
title on one line. Buzz itself gives a YouTube link only an inline label. In Buzz 1.0.16 and later both cards are
Buzz's own small link card (its SmallCard, the size of its web page cards), so nothing they load moves the conversation. Buzz reads only the first 512 KB of a
page's head and YouTube's own watch page names its title further in, so el-unfurl reads the same video's
music.youtube.com page, and the thumbnail from i.ytimg.com. The video plays on YouTube.

On Buzz 1.0.16 and later, a store link like `/products/camera?variant=123` gets a small product card.
If the variant page times out, is missing or has no title, el-unfurl tries the product page without the variant.
The channel and thread share a pending read. If the store rate limits a request, previews pause reads from that store for one minute.
If direct reads fail, the team service tries the public variant URL.
The link still opens the selected variant. If no read works, the card uses the product name from the address.

For ordinary public HTTPS pages, Buzz's **Link previews** draws the card first. When it reports an empty card
(including a title alone), el-unfurl tries the team service for a title and thumbnail. If that fails the original
card stays. Specialized renderers take priority. Drafts and quiet channels keep Buzz's own web preview behavior.
Disabling **Link previews** disables this recovery for ordinary pages.

In every message, some long links read as short names after their site's mark, in the link's own colour:

- a Linear issue link as its key, such as GRO-1476;
- an Intercom conversation link (app.intercom.com, app.eu.intercom.com or app.au.intercom.com, inbox or
  conversations address) as Intercom #215467;
- a gitlab.com merge request link as group/project!12 and an issue link as group/project#7. A project in subgroups
  reads as its top-level group and its own name: gitlab.com/acme/platform/api reads as acme/api.

The link still opens what it opened before, shows the full address on hover and copies as itself. A link written
with its own label also reads as the short name, since Buzz does not give plugins the label. Nothing is fetched for
it. GitHub links are left to Buzz, which already names repositories, pull requests, issues and commits.

A Linear issue link gets no card. Linear shows a page only to someone signed in, so Buzz's web page card for it held
nothing but "Linear" and linear.app. Click the link or its key to open the issue: beside the conversation with the
Linear plugin, in the browser without it.

You can turn the cards off in chosen channels (see Settings). The short names show everywhere.

## How to use it

In [EL Hub](../README.md#install-el-hub), choose **Optional → el-unfurl → Install**. To install directly from Git,
use this repository, branch `main`, folder `unfurl`. Review the three HTTPS origins and the public page and image
reads, and select **Install plugin**. Each viewer enables the plugin individually.

Already using a local copy? The plugin ID is still `enrichlayer.unfurl`. Follow
[Switch an existing installation to public main](../README.md#switch-an-existing-installation-to-public-main).

Cards appear below messages with links. Click the card or press Enter while it has focus to open the original link
for the full post, photos or video. Unavailable posts keep their ordinary link. Use angle brackets around a URL to
suppress a preview in Buzz.

Each card in a message has an X in its top corner, shown when you point at the card or move to it with the keyboard:

- On a message you may edit (your own, or one an agent you own wrote), **Remove preview for everyone** asks Buzz to
  rewrite that link in the message as `<url>`, an ordinary edit, so no one gets the card.
- On anyone else's message, or where Buzz cannot make that edit, **Hide preview** hides that card for you on this
  device only. The same link in other messages keeps its card.

## Settings

In Buzz's Settings, under the community, **el-unfurl link previews** lists your channels, each with a switch. A channel
switched on gets no link preview cards: its links stay ordinary links and el-unfurl fetches nothing for them. It
applies to the channel you have open in a window and its threads. Where a channel's messages show elsewhere, such as
the standups channel inside the Standups page, cards still show.

Where you have not chosen, the team's default decides: EL Hub names the standups channel (team-daily), which is then
quiet "by team default". Your own choice always wins, in either direction. Without EL Hub there is no default, and
nothing changes for anyone until they switch a channel. A change applies at once, in every window.

## Access it asks for

`manifest.json` asks for:

- `https://publish.x.com`: a post's author and text, by its post ID.
- `https://cdn.syndication.twimg.com`: the metadata of a post's photos and videos.
- `https://pbs.twimg.com`: the small photos and video thumbnails a post card shows.
- `publicPages`: to read video, product and public web titles. Buzz fetches the page without cookies.
- `publicImages`: to read a post's photos and video, product and web thumbnails.

The plugin uses these Buzz services (`inject` in `src/index.ts`):

- `react`: to draw the cards, the short links and the Settings card.
- `conversation`: to register the cards as link previews and the short names as link renderers.
- `host`: to make the requests above.
- `navigation`: to know which channel a window has open, so its cards can stay quiet.
- `relay`: to read your channels and their names, for the Settings list and the team default.
- `settingsCards`: to add the Settings card.

It also uses Buzz's own switch from its optional `ui` service, where Buzz has it.

## What it stores and shares

When Buzz displays a post link, this device asks X for the post by its ID; X sees your IP address and the requested
IDs. For a product link, the store and image provider see your IP address and the requested addresses.
For an empty web preview or failed product read, the [team service](../helpers/product-preview/README.md)
receives your IP and the public HTTPS URL, including its path and query. The plugin drops fragments and skips
local names, credentials, known account routes and common signed links. These checks cannot recognize every
private link. Write a sensitive link as `<https://…>` to suppress previews. The plugin sends no surrounding
message text, channel or account information. It reuses recent results in memory for one minute.
Buzz reads thumbnails directly from image providers.
For a YouTube link, Buzz fetches the video's title and thumbnail from YouTube, without cookies; YouTube sees your
IP address and the video's ID. Preview content is not part of Buzz's messages or search, and nothing
is sent anywhere else.

It stays on this device, even after the message is deleted:

- `enrichlayer.unfurl.posts.v1` in Buzz's local storage: post text, up to 200 entries, for up to 30 days after they
  were last checked. What versions before 2.0.0 stored for web pages and site icons is removed when the plugin starts.
- `enrichlayer.unfurl.media.v1` in the Cache API: image bytes, 100 MB in total, the least recently viewed images
  removed first as new ones arrive.
- `enrichlayer.unfurl.quiet.v1` in local storage: the channels you switched, per community and person, on this
  device only, up to 200 channels in each of 20 communities.
- `enrichlayer.unfurl.hidden.v1` in local storage: the cards you hid, by community, message and link, on this device
  only, the newest 500.
- `enrichlayer.plugin-version:enrichlayer.unfurl` in local storage: the plugin's version, recorded at start, which
  EL Hub reads.

It reads `enrichlayer.team-defaults.v1`, which EL Hub writes, for the team's quiet channels, and never writes it.

## Development

`src/` is the source and `plugin.js` is built from it; never edit `plugin.js` by hand. From the root of this
repository:

- `npm run build` builds `plugin.js`.
- `npm run typecheck` checks the types, of the tests in `test/` too.
- `npm test -- unfurl` runs the tests in `test/`, which exercise the built `plugin.js`.
- `npm run sync:check` checks the build, the version stamp and that this folder stands on its own.

`npm run export -- unfurl <dir>` writes this folder as a repository of its own, which builds the same `plugin.js`.

## Standard files

`src/standard/` is a copy of the repository's standard (`shared/standard/`), written by `npm run sync`: edit the
source there, never the copy. This plugin carries the core files and the optional `linear-link-urls`, `link-marks`
and `short-links` modules (the short names and marks of Linear, Intercom and GitLab links), listed in
`src/standard.json`.

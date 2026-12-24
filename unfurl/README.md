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
For Shopee product links inside traffic checks, only the same-store numeric product path goes to the service.
If the listing is unavailable, the card identifies the product by number. Clicking still opens the shared link.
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
- `processes`: `unfurl-broker` starts the optional local helper `enrichlayer-unfurl-broker`, which previews links behind a sign-in through a broker the person configured. The plugin holds no organization's hosts and no credentials.

The plugin uses these Buzz services (`inject` in `src/index.ts`):

- `react`: to draw the cards, the short links and the Settings card.
- `conversation`: to register the cards as link previews and the short names as link renderers.
- `host`: to make the requests above, and to start the optional helper.
- `navigation`: to know which channel a window has open, so its cards can stay quiet.
- `relay`: to read your channels and their names, for the Settings list and the team default.
- `settingsCards`: to add the Settings card.

It also uses Buzz's own switch from its optional `ui` service, where Buzz has it.

### Authenticated unfurl brokers (optional, for internal/SSO links)

Any organization can preview its own Cloudflare Access or SSO-protected links (CRM deals, internal docs, dashboards) without placing credentials inside Buzz Desktop:

1. Put `helpers/unfurl-broker/broker.mjs` on Buzz's executable search path as `enrichlayer-unfurl-broker` (`chmod +x`; it needs Node 18 or later).
2. Create `~/.config/el-unfurl/brokers.json` and make it private (`chmod 600`). `EL_UNFURL_BROKERS_CONFIG` names another file.
   ```json
   {
     "brokers": [
       {
         "name": "Internal Apps",
         "hostPatterns": ["*.yourcompany.internal"],
         "brokerUrl": "https://unfurl.yourcompany.com/api/unfurl",
         "tokenEnv": "YOUR_UNFURL_BROKER_TOKEN"
       }
     ]
   }
   ```
3. Your broker endpoint (contract `el-unfurl-broker/v1`) accepts `POST <brokerUrl>` with `{ "url": "https://..." }`, enforces its own authentication and host allowlist server-side, and returns `{ "title": "...", "subtitle": "...", "provider": "...", "badge": "...", "url": "https://..." }`, or `{ "error": "...", "message": "..." }` for a link it will not preview.

`hostPatterns` are exact hosts (`crm.example.com`) or `*.example.com`, which matches any host ending in `.example.com` and nothing else: not `example.com`, not `evilexample.com`, not `x.example.com.evil.test`.

#### Credentials

A rule authenticates with a bearer token, with named request headers, or with both. Each value comes from an environment variable or from the config file:

| What | From an environment variable | Kept in the config file |
| --- | --- | --- |
| `Authorization: Bearer <token>` | `"tokenEnv": "VAR"` | `"token": "..."` |
| A named header | `"headers": { "<Name>": { "env": "VAR" } }` | `"headers": { "<Name>": { "value": "..." } }` |

Buzz Desktop started from the Dock does not see variables set in a shell profile, so a value kept in the file is the dependable choice there. The helper uses a value from the file only while nobody else can read the file (`chmod 600`).

A header name is letters, digits and hyphens. Headers that belong to the request or change where it goes are refused, and a rule that lists one is skipped whole: `Host`, `Cookie`, `Authorization` (use `token`), `Content-Length`, `Content-Type`, `Accept`, `Origin`, `Referer`, `User-Agent`, `Connection`, `Transfer-Encoding`, `Upgrade`, `Forwarded`, `Via`, and any `Proxy-`, `Sec-` or `X-Forwarded-` header. At most 8 headers per rule.

#### Example: a broker behind Cloudflare Access

Links on `*.wip.enrichlayer.com` are previewed by Control Panel's broker, which sits behind Cloudflare Access. Each person uses their own Control Panel personal access token (its client ID and secret); there is no shared credential and no Access bypass.

```json
{
  "brokers": [
    {
      "name": "Control Panel",
      "hostPatterns": ["*.wip.enrichlayer.com"],
      "brokerUrl": "https://cp.enrichlayer.com/api/unfurl",
      "headers": {
        "CF-Access-Client-Id": { "value": "<your PAT's client ID>" },
        "CF-Access-Client-Secret": { "value": "<your PAT's client secret>" }
      }
    }
  ]
}
```

With environment variables instead: `"CF-Access-Client-Id": { "env": "CP_ACCESS_CLIENT_ID" }, "CF-Access-Client-Secret": { "env": "CP_ACCESS_CLIENT_SECRET" }`.

To see authenticated cards before sending, set `"previewDrafts": true` at the top level of your private configuration, update the helper and restart the plugin. This sends matching URLs from unsent drafts to their configured brokers. Leave it off (the default) to preview only posted links.

For a local fallback, set `"wipLinearFallback": true` at the top level of your private configuration and update the helper.
If the Control Panel broker returns HTTP 5xx for a Factory preview, the helper looks up the issue key from the hostname
using your VerticalInt profile in `el-linear` (on macOS, `~/Library/pnpm/el-linear`). Only the key goes to Linear.
The card shows the issue title, “Preview status unavailable”, the key and the page path. It opens the original URL.
Successful broker cards take priority. Access denials never trigger the lookup.

#### Local Access titles (optional)

For a trusted HTML site without a broker endpoint, add a top-level `accessTitles` array to the private helper config.
For example, `"accessTitles": ["https://docs.example.org/handbook/", "https://app.example.org/dashboard"]`.
A trailing slash allows descendants. Otherwise only the exact path is allowed. Use only trusted origins and
read-only routes. Viewing a matching link in a sent message triggers a local authenticated GET.

The helper uses the existing `CF_ACCESS_CLIENT_ID` and `CF_ACCESS_CLIENT_SECRET` environment variables.
It skips queries, strips fragments, rejects redirects and reads only a bounded HTML title. It never retrieves a
protected image. Update the helper executable separately and reload Buzz after changing rules.
The helper reserves the configured hosts for private previews even when a path is not allowed.

#### Checking a setup

- `enrichlayer-unfurl-broker check` lists each rule's name, host patterns, broker host, header names and what is still missing. It never prints a value.
- `enrichlayer-unfurl-broker unfurl <https-url>` prints `{ "card": { ... } }`, or `{ "card": null, "error": "...", "message": "..." }`: `not-configured` (a value is missing; the message names the header or variable), `no-broker` (no rule matches the link's host), `broker-refused` (the broker answered with an error or no preview) or `broker-unreachable` (no answer, a redirect, or not JSON).

#### What is sent where

- Credentials are read only by the helper. They never enter Buzz Desktop, the plugin or `localStorage`, and are never printed or put in an error.
- Broker credentials are sent only to the rule's `brokerUrl`, which must be `https://`, and only for a link whose host matches the rule. A redirect is never followed, so a credential never reaches another address. Nothing is sent while a configured value is missing.
- The plugin learns only the host patterns and, per link, the preview's title, subtitle, provider, badge and address. Without the helper or a matching rule, nothing is fetched.

## What it stores and shares

When Buzz displays a post link, this device asks X for the post by its ID; X sees your IP address and the requested
IDs. For a product link, the store and image provider see your IP address and the requested addresses.
For an empty web preview or failed product read, the [team service](../helpers/product-preview/README.md)
receives your IP and the public HTTPS URL, including its path and query. The plugin drops fragments and skips
local names, team infrastructure subdomains, internal paths, credentials, known account routes and common signed links. These checks cannot recognize every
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

### Customer cards on this device

Install the current local helper as described above. In the private brokers.json file, add
`"customerCards": { "intercomWorkspace": "yourappid", "twentyHost": "crm.example.org" }`
and reload the plugin. Either field can be omitted. Only sent messages use these previews.

For app.intercom.com, the helper uses el-vault to read EL_ACCESS_INTERCOM_TOKEN, checks the workspace
with Intercom and reads the conversation subject, customer name or domain, state and assignee.
For Twenty, it uses el-twenty with your configured access to read an opportunity, company or interaction.
Use the exact host of your Twenty instance. The helper returns only card fields, leaves the original link
intact and never forwards these links to the public preview service. Status refreshes when you return
after a minute. A missing reader or denied request leaves the original inline link.

### Team-managed private previews

In Buzz settings, open Private link previews and select an available provider. Sign in with your own account.
Paste the short-lived pairing code into the same provider's field and choose Connect. Do not send that code in chat.
A device connection lasts up to 30 days. Disconnect removes the grant from the service. To revoke the app itself,
use the provider's connected-app settings.

These connections require no executable or configuration file. They take priority over local customer rules.
A refused or disconnected team connection never retries with local credentials. Existing local-only setups continue
to work until connected. Only links in sent messages trigger private lookups. The service receives the record type
and ID, never the original query, URL fragment, message text or channel. See helpers/private-preview for deployment.

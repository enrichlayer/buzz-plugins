# Enrich Layer

## What it does

Enrich Layer looks up people and companies with your own Enrich Layer API key. Give it a profile URL or a work email
and it shows the person's profile: their role, career, education, skills, contact details and recent posts. Give it a
company's website, or a link to any page of it, and it looks the website up as its root domain: Enrich Layer names the
one company it belongs to (two credits, also when there is none), and its full profile follows (one credit). A company
is looked up by its website only, never by name.

Lookups you make can be shared with your Buzz community, so a teammate who looks up the same person sees your copy
and spends no credits.

## How to use it

- Open the Enrich Layer page. Add your API key the first time. Type a profile URL, an email or a company's
  website in the search field and press Look up. The profile opens in a panel beside your lookups.
- In a conversation, a profile or company website link gets an [Enrich] link after it, and a message with an email
  gets one under it. Click [Enrich] to look the person or company up where you are; click [View] to open it. Links to
  common platforms (YouTube, X, Meta's sites, GitHub, Slack and other work tools) and to your own sites get no [Enrich].
- Ask your Buzz agent to "enrich this contact" or to look up a company. It answers from your history or your team's
  lookups when it can, and asks you before it spends credits unless you turned that off.

The page lists your lookups and your team's: All, Mine or Team, and people, companies or both. Refresh in a panel
asks Enrich Layer for fresh data.

## Settings

Settings is the gear beside the search field.

- **API key**: replace or remove the key.
- **Ask before my agent looks someone up** (on by default): your agent asks you in Buzz before it uses credits.
  People already in your history are answered without asking.
- **Share lookups with my community** (on by default): your lookups are published to your Buzz community and you see
  theirs. Emails, phone numbers and posts are never shared. Buzz 1.0.16 and later do not accept shared lookups: the
  first one Buzz turns down is removed from its outbox, and that version of Enrich Layer shares no more there (the Team
  view says so). Lookups and teammates' earlier shared lookups keep working.
- **Skip these sites**: links to these sites and their subdomains get no [Enrich]. Built-in sites and your
  organization's are listed; switch one off to get [Enrich] there again, or add your own.
- **Clear history**: removes your lookups from this computer. It does not remove what was shared.

Your organization can set the two switches' defaults, and add sites to skip; a switch you have not changed follows
them. The Don't share
button beside the search keeps your next lookup private.

## Access it asks for

The manifest asks for two network origins: `https://api.enrichlayer.com`, where every lookup goes,
and `https://enrichlayer.com`, where a website's company is looked up (`/api/v2/company/resolve`). Both go
through Buzz, with your key. It asks for no files or other host access. The plugin uses these Buzz services
(`inject` in `src/index.ts`):

- `react`: to draw the page, the panels and the links in messages.
- `pages`: to add the Enrich Layer page.
- `panels`: to open a person or company in a panel beside a conversation.
- `host`: to send requests to Enrich Layer and to copy a website or a name.
- `relay`: to share lookups with your community and read theirs with your teammates' names and pictures, and to
  read your own email addresses from your Buzz profile, so your own email gets no [Enrich].
- `agents`: to give your agent the `enrich_contact` and `enrich_company` tools.
- `conversation`: to draw [Enrich] after links and under messages.
- `navigation`: to open the Enrich Layer page from a message, and to know which conversation is shown.

It also reads two optional services: Buzz's own controls (`ui`) and its notices (`notices`), which ask you before
your agent spends credits.

## What it stores and shares

It keeps these in this computer's Buzz storage:

- `enrichlayer.enrich.api-key.v1`: your API key. It is never shared or synced.
- `enrichlayer.enrich.history.v1`: the people you looked up, newest first, at most 200. Older lookups lose their
  posts first when the history grows large.
- `enrichlayer.enrich.company-history.v1`: the companies you opened, at most 200, with their full profiles once you
  have them.
- `enrichlayer.enrich.ask-agent.v1` and `enrichlayer.enrich.team-sharing.v1`: the two switches, once you change them.
- `enrichlayer.enrich.view.v1`: which lookups the page lists.
- `enrichlayer.enrich.share-refused.v1`: the Enrich Layer version whose shared lookups each community's Buzz turned
  down, so that version shares no more there.
- `enrichlayer.enrich.skip-sites.v1`: the sites you added to Skip these sites, and those you switched off (at most
  200 each).
- `enrichlayer.plugin-version:enrichlayer.enrich`: its version, for a plugin manager your organization may run.

It reads `enrichlayer.team-defaults.v1`, your organization's defaults, when your organization sets them; without them
every setting has the default above. It needs no other plugin.

It sends each lookup's identifier, or the company's website, to Enrich Layer with your key. With sharing on,
each person and each company profile you look up that is not private is published to your Buzz community's relay,
without emails, phone numbers or posts, and so is the list of people you looked up. It keeps your history until you
clear it and your key until you remove it; clearing does not remove what was shared.

## Development

`src/` is the source and `plugin.js` is built from it; never edit `plugin.js` by hand. From the root of this
repository:

- `npm run build` builds `plugin.js`.
- `npm run typecheck` checks the types, of the tests in `test/` too.
- `npm test -- enrich` runs the tests in `test/`, which exercise the built `plugin.js`.
- `npm run sync:check` checks the build, the version stamp and that this folder stands on its own.

`src/api-types.ts` is generated from Enrich Layer's published API description (`npm run gen:api-types`); never edit
it by hand. `npm run export -- enrich <dir>` writes this folder as a repository of its own, which builds the same
`plugin.js`.

## Standard files

`src/standard/` is a copy of the repository's standard (`shared/standard/`), written by `npm run sync`: edit the
source there, never the copy. This plugin carries the core files only; it has no `src/standard.json`.

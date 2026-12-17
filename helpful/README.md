# Answer ratings

## What it does

Asks "Was this answer helpful?" under an agent's answer, with 1 to 5 stars and an optional note, and sends the rating
to the service your community chose. It is for any Buzz community that runs an agent and wants to know which answers
help. A community that has not set it up sees its messages as always.

## How to use it

Under an answer that can be rated, choose a star: the rating is sent at once. **Add a note** opens a text field for
what was good or missing. Choose another star, or send another note, to replace what you sent. When a rating cannot be
sent, the line says why and offers **Retry**.

An answer can be rated when the agent ends it with a blank line and then this line, the last of the message:

```text
[//]: # (agent-answer:v1 {"prompt_version":"2026-01","model":"example-model","tools_called":["search"]})
```

- It is a Markdown link definition: Buzz shows nothing for it, with or without this plugin. **The blank line before it
  is required**; without one, Markdown reads the line as part of the paragraph above and Buzz shows it.
- All three fields are required and no others are allowed. Values use only letters, digits and `. _ : / -`, up to 128
  characters each, with up to 64 tools; the whole line is at most 4,096 characters.
- A line in any other form is ignored. Nobody is asked to rate their own message.

## Settings

Each person who rates needs the helper program, on macOS or Linux, with Node 22.7 or newer. From a copy of this
repository:

```sh
mkdir -p ~/.local/bin ~/.config/buzz-answer-ratings
install -m 755 helpers/answer-ratings/buzz-answer-ratings.mjs ~/.local/bin/buzz-answer-ratings
install -m 600 /dev/null ~/.config/buzz-answer-ratings/config.json
```

`~/.local/bin` must be on your login shell's `PATH`. The last command makes an empty file only you can read (it
empties an existing one). Put each community's address, its rating service and any headers the service asks for in it:

```json
{
  "communities": {
    "wss://community.example": {
      "endpoint": "https://ratings.example/api/ratings",
      "headers": { "Authorization": "Bearer YOUR_TOKEN" }
    }
  }
}
```

Ratings go only to the service listed for the community the answer is in. Check the setup with:

```sh
echo '{"action":"status","community":"wss://community.example"}' | buzz-answer-ratings
```

It prints `"configured":true`, or what is wrong. Buzz shows the stars within a minute, on the next answer you scroll to.

The service receives an HTTPS `POST` with this JSON and answers `200` with `{"ok":true}` within 4 seconds. A person
can rate the same answer again, and a rating may be sent twice, so it keeps one per `message_id` and `rater_pubkey`.

| Field | Value |
| --- | --- |
| `message_id`, `channel_id` | The answer and its channel |
| `thread_id` | The thread's first message, or `null` for an answer outside a thread |
| `agent_id` | The answer's author (public key) |
| `prompt_version`, `model`, `tools_called` | From the agent's line |
| `rating` | A whole number from 1 to 5 |
| `rater_pubkey` | The person rating, as Buzz reports them: it is not signed, so do not treat it as proof of identity |
| `note` | Up to 2,000 characters, or `null` |
| `created_at` | When it was sent (ISO 8601) |

## Access it asks for

`manifest.json` asks to run one program, `buzz-answer-ratings`, because a Buzz plugin must name its network addresses in
advance and this one's is each community's choice. The helper holds the address and the credential; neither reaches the
plugin, Buzz's storage or a log. It sends only to that address and follows no redirect.

- `react`: draws the line.
- `conversation`: adds it under messages.
- `relay`: reads which community is open and who is signed in.
- `host`: runs the helper.

Buzz's own button and text field are used when Buzz offers them.

## What it stores and shares

It keeps your last 200 ratings with their notes on this device, under `enrichlayer.helpful.ratings.v1`, so that an answer
still shows your stars after a restart; the oldest leave first. Choosing a star or **Send note** sends the fields above
to your community's rating service, through the helper. It publishes nothing to Buzz.

## Development

`src/` is the source and `plugin.js` is built from it; never edit `plugin.js` by hand. From the root of this
repository:

- `npm run build` builds `plugin.js`.
- `npm run typecheck` checks the types, of the tests in `test/` too.
- `npm test -- helpful helpers/answer-ratings` runs this plugin's tests, which exercise the built `plugin.js`, and the helper's.
- `npm run sync:check` checks the build, the version stamp and that this folder stands on its own.

`npm run export -- <folder> <dir>` writes this folder as a repository of its own, which builds the same `plugin.js`.

## Standard files

`src/standard/` is a copy of the repository's standard (`shared/standard/`), written by `npm run sync`: edit the
source there, never the copy. This plugin carries the core files and no optional modules.

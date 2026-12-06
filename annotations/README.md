# Annotations

## What it does

Annotations lets you comment on part of a message. You select text in a message, write a comment, and the plugin
posts it as a reply in that message's thread, quoting what you selected and linking back to the message. Anyone with
the plugin sees the reply as an annotation card; anyone without it sees an ordinary reply with the quote and the
comment.

## How to use it

1. Select text inside one message. An **Annotate selection** button appears next to the selection.
2. Click it, or press Cmd+Shift+M (Ctrl+Shift+M on Windows and Linux).
3. Write your comment and click **Send annotation**, or press Cmd+Enter (Ctrl+Enter). Esc or **Cancel** closes the
   editor without sending.

Before sending, the plugin reads the message again from the relay and checks that the selected text is still in it,
in one place only. If the message has changed, it asks you to select the text again. A selection inside a code block is
anchored to that block and its line numbers instead of the text around it. This works on Buzz's own code blocks and,
when el-buzz-theme is on, on the theme's; Annotations needs no other plugin.

In the thread, an annotation card shows the quote, the comment and an **Open source message** button that opens the
message the text came from.

## Settings

None.

## Access it asks for

The manifest asks for no network, files or other host access. The plugin uses these Buzz services
(`inject` in `src/index.ts`):

- `react`: to draw the annotation card.
- `relay`: to read the selected message again before sending, and to send the reply in its thread.
- `conversation`: to draw annotation replies as cards.

## What it stores and shares

It stores nothing of its own on this device; at start it records its version under
`enrichlayer.plugin-version:enrichlayer.annotations`, which EL Hub reads. It sends one thing: the annotation reply,
a Buzz message in the thread of the selected message, which the channel's members see. The reply holds your comment,
the selected text and, at its end, a hidden marker with the message's id and either up to 120 characters of the text
on each side of the selection, or for code the language, the code block (up to 8,000 characters), the line numbers
and a SHA-256 digest of the message.

## Development

`src/` is the source and `plugin.js` is built from it; never edit `plugin.js` by hand. From the root of this
repository:

- `npm run build` builds `plugin.js`.
- `npm run typecheck` checks the types.
- `npm test -- annotations` runs the tests in `test/`, which exercise the built `plugin.js`.
- `npm run sync:check` checks the build, the version stamp and that this folder stands on its own.

`npm run export -- annotations <dir>` writes this folder as a repository of its own, which builds the same
`plugin.js`.

## Standard files

`src/standard/` is a copy of the repository's standard (`shared/standard/`), written by `npm run sync`: edit the
source there, never the copy. This plugin carries the core files and the optional `buzz-components` module, listed
in `src/standard.json`, which also scopes its copy of those styles to the plugin's own elements
(`buzzComponentsRoot`: `[data-el-annotation]`).

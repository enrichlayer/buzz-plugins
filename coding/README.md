# Coding controls

## What it does

Coding controls lets you answer a coding agent's questions and permission requests in ordinary Buzz threads, with
buttons instead of typed commands. It also shows the agent's work plan as a checklist, and a work panel beside the
thread with that checklist, the questions waiting for you and the evidence posted in the thread (screenshots,
recordings, files and review links).

Questions and answers stay ordinary signed messages. A person without the plugin, or on mobile, reads the same
question as text and answers with `!choose <question> <option>`. A button gives no permission by itself: the agent
that asked checks who answered and whether the answer counts.

## How to use it

- **A question in a thread.** Choose an option. A question that takes several answers, or a written answer
  (**Other…**), has a **Send answer** button. The card then shows whether your answer was sent and what the asking
  session did with it.
- **A shared question or permission request.** Choose your answers and submit them. Only the agent's owner can
  decide a permission request. If someone else answered first, the card says so and shows their answer.
- **A work plan.** The agent's plan message shows as a checklist with each step's state. In its thread, the latest plan is
  shown with the composer. Open the Work panel beside the thread to see every step with its blocker, waits, results and question,
  the questions for you, and the evidence. **Discuss this capture** replies about an image or video, at the
  current time of a video.
- **Suggested prompts.** When an agent suggests next prompts, the composer offers them as buttons that add the
  prompt to your draft. Nothing is sent until you send it.
- **Question rounds.** A round message lists its questions with a link to each one in its thread. When an Operator
  question blocks work in a channel, the composer shows a link to the oldest one.

## Settings

None.

## Access it asks for

The manifest asks for no network, files or other host access. The plugin uses these Buzz services
(`inject` in `src/index.ts`):

- `react`: to draw the cards, the composer parts and the panels.
- `relay`: to read the thread, its questions, answers and plan, and to send your answers and replies.
- `conversation`: to draw questions, plans, rounds and suggestions in messages, and to add the work plan, the
  question link and the suggested prompts to the composer.
- `agents`: to give agents two tools, `coding_update_plan` (the thread's work plan) and `coding_ask_question` (a
  question for a person in the thread), and instructions for using them.
- `panels`: to add the work panel, the evidence panel a capture reply opens, and the permission requests and pending
  questions panels Deck 1.0.3 draws inside its own page (opened by Buzz itself they show nothing; they go once Deck
  stops drawing them).
- `navigation`: to open a message in its thread, and a Linear issue a plan step names on Linear's page. Without the
  Linear plugin the link says "Buzz could not open the issue."

## What it stores and shares

It stores nothing of its own on this device; at start it records its version under
`enrichlayer.plugin-version:enrichlayer.coding`, which EL Hub reads. A reply about a capture you have not sent yet is
kept in memory for the current connection only.

What it sends is a Buzz message or artifact in the thread you are in, seen by the channel's members: your `!choose`
reply to a question, the next revision of a shared question when you answer or cancel it, and your reply about a
capture. The agent tools send the plan message (edited in place), the question message and the record of its
accepted answer in the agent's thread.

To label evidence, it reads the capture files (`capture.json`, `data.json`) attached in the thread through Buzz's
media address, and keeps what it read while the panel is open.

## Development

`src/` is the source and `plugin.js` is built from it; never edit `plugin.js` by hand. From the root of this
repository:

- `npm run build` builds `plugin.js`.
- `npm run typecheck` checks the types, of the tests in `test/` too.
- `npm test -- coding` runs the tests in `test/`, which exercise the built `plugin.js`.
- `npm run sync:check` checks the build, the version stamp and that this folder stands on its own.

`npm run export -- coding <dir>` writes this folder as a repository of its own, which builds the same `plugin.js`.

## Standard files

`src/standard/` is a copy of the repository's standard (`shared/standard/`), written by `npm run sync`: edit the
source there, never the copy. This plugin carries the core files and the optional `buzz-components` module, listed
in `src/standard.json`.

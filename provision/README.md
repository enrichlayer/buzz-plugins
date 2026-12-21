# Provision

## What it does

Provision creates personal role agents (Tools Assistant, Tools Engineering, Tools Marketing and Tools Sales) in
the Buzz community you have selected, and fixes agents whose stored type Buzz cannot run. It works only in the Buzz
desktop app: Buzz has no plugin API that creates an agent, so Provision calls the app's own agent commands.

## How to use it

1. Sign in to Buzz and select the community, then open the Provision page.
2. Press **Check team agents**. The table lists each role as present or missing, with its public key and agent type.
3. Give any missing role a nickname or keep its default. Provision reserves the Factory and Orchestrator prefixes for automation. Someone else can pick the same nickname in their own account.
4. Press **Create N missing agents** to create the missing roles. Only the roles listed by the last check are created,
   and only for the same community. Provision remembers newly created public keys on this device by community, owner and role. A rename keeps the link. If a linked agent goes missing, check its status in Agents before replacing it.
5. If a role's type needs repair, press **Fix type** in its row. To fix an agent that is not in the table, open
   **Repair a stranded agent**, paste its 64-character public key and press **Repair type to …**.
6. **Configure agents** opens Buzz's Agents page.

An existing Tools Orchestrator still fills the assistant role. This page never issues official orchestrator identities. The naming check covers Provision. A name alone does not prove that another Buzz client registered an official bot.

If the community's address is not a relay URL, open **Use a different relay** and type the relay address.

## Settings

None.

## Access it asks for

The manifest asks for no network, files or other host access. Its description says what it does instead: it calls
three of the desktop app's own commands through Tauri's invoke, which the access dialog does not list:

- `app_agent_list`: to find the agents that already exist.
- `app_agent_create`: to create a missing role's agent for the signed-in owner on the selected relay.
- `app_agent_set_type`: to change an agent's stored type to the one Buzz has registered.

It uses these Buzz services (`inject` in `src/index.ts`):

- `react`: to draw the page.
- `pages`: to add the Provision page.
- `navigation`: to open Buzz's Agents page.

Provision uses Buzz’s text fields when the ui service is available. It also reads `agents`, for the registered agent types, and `communityReader`, for
the signed-in owner and the selected community.

## What it stores and shares

Provision stores newly created public keys in localStorage under `enrichlayer.provision:role:v1:<relay>:<owner>:<role>`.
It saves no credentials there.

At start it records its version in localStorage under `enrichlayer.plugin-version:enrichlayer.provision`, which EL
Hub reads. After each check it writes the result to sessionStorage under `el.readiness.v1:roles:<origin>:<owner>`
and sends the `el-readiness-changed` window event, so EL Hub can show it; sessionStorage lasts until the app's window
closes. The plugin makes no network request of its own: an agent it creates is saved by the app's command, with its
key and the owner's attestation, in the app's agent store, and a type it repairs is changed there.

It reads nothing that another plugin writes. Without EL Hub it works the same; only the version and readiness
reports go unread.

## Development

`src/` is the source and `plugin.js` is built from it; never edit `plugin.js` by hand. From the root of this
repository:

- `npm run build` builds `plugin.js`.
- `npm run typecheck` checks the types.
- `npm test -- provision` runs the tests in `test/`, which exercise the built `plugin.js`.
- `npm run sync:check` checks the build, the version stamp and that this folder stands on its own.

`npm run export -- provision <dir>` writes this folder as a repository of its own, which builds the same `plugin.js`.

## Standard files

`src/standard/` is a copy of the repository's standard (`shared/standard/`), written by `npm run sync`: edit the
source there, never the copy. This plugin carries the core files and the optional `buzz-components` module, listed
in `src/standard.json`, which also scopes its copy of the component styles to the Provision page
(`buzzComponentsRoot`), so they style nothing outside it.

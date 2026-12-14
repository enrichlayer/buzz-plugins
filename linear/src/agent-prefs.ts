// Ask agent's choices on this device: whether it is on for a person, the chosen agent per community and its Linear
// thread, and the words for what the page shows.
import type { Agents } from "@buzz/author";
import { isObject, list } from "./standard/json";
import type { KeyValueStorage } from "./standard/storage";
import { readStoredJson, writeStored } from "./standard/storage";

/** Whether JSON this module parsed itself is an object, which it may then change before writing it back. */
const isParsedObject = (value: unknown): value is Record<string, unknown> => isObject(value);

/** Ask agent, per person on this device: off until their first click on the Ask agent button, off again from View. */
export const AGENT_BETA_STORAGE = "enrichlayer.linear.agent-beta.v1";
export function readAgentBeta(storage: KeyValueStorage | null | undefined, person: string | undefined): boolean {
  return readPersonFlag(AGENT_BETA_STORAGE, storage, person);
}
export function writeAgentBeta(storage: KeyValueStorage | null | undefined, person: string | undefined, on: boolean): void {
  writePersonFlag(AGENT_BETA_STORAGE, storage, person, on);
}

/** "Ask before my agent changes Linear", per person on this device: off unless they turn it on from View. */
export const AGENT_CONFIRM_STORAGE = "enrichlayer.linear.agent-confirm.v1";
export function readAgentConfirm(storage: KeyValueStorage | null | undefined, person: string | undefined): boolean {
  return readPersonFlag(AGENT_CONFIRM_STORAGE, storage, person);
}
export function writeAgentConfirm(storage: KeyValueStorage | null | undefined, person: string | undefined, on: boolean): void {
  writePersonFlag(AGENT_CONFIRM_STORAGE, storage, person, on);
}

/** A per-person on/off stored as a JSON map of person to `true`. */
function readPersonFlag(key: string, storage: KeyValueStorage | null | undefined, person: string | undefined): boolean {
  if (!person) return false;
  // `?? null`: no storage reads nothing (the standard's helpers take undefined as "this window's").
  const people = readStoredJson(key, storage ?? null);
  return isObject(people) && people[person] === true;
}
function writePersonFlag(key: string, storage: KeyValueStorage | null | undefined, person: string | undefined, on: boolean): void {
  if (!person) return;
  // Unreadable or malformed stored JSON writes nothing (the parse throws), unlike readStoredJson's undefined: kept here.
  try {
    const people = JSON.parse(storage?.getItem(key) ?? "null") ?? {};
    if (isParsedObject(people)) {
      if (on) people[person] = true; else delete people[person];
    } else if (on) {
      // Stored JSON that is not an object takes no property (setting one throws in a module): nothing is written.
      return;
    }
    storage?.setItem(key, JSON.stringify(people));
  } catch {}
}

/** The Workspace tab id of the agent chat beside issue tabs. */
export const AGENT_TAB = "enrichlayer.linear.agent";
export const AGENT_STORAGE = "enrichlayer.linear.agent.v1";

/** Buzz's agents snapshot (ctx.agents.snapshot()) and one agent in it. */
export type AgentsSnapshot = ReturnType<Agents["snapshot"]>;
export type LocalAgent = AgentsSnapshot["agents"][number];

/**
 * Agents this Buzz runs in the selected community (where ctx.agents.addTool reaches), the viewer's own first.
 * Hosts without `running` fall back to the viewer's own agents.
 */
export function localAgents(snapshot: Partial<Pick<AgentsSnapshot, "agents" | "running">> | null | undefined, viewer: string | undefined): LocalAgent[] {
  const agents = list(snapshot?.agents);
  const running = Array.isArray(snapshot?.running) ? new Set(snapshot.running.map((agent) => agent?.pubkey)) : null;
  return agents
    .filter((agent) => typeof agent?.pubkey === "string" && !agent.deleting && !agent.unfinished && (running ? running.has(agent.pubkey) : agent.owner === viewer))
    .sort((a, b) => Number(b.owner === viewer) - Number(a.owner === viewer));
}

/** A channel of Buzz's channel list, as far as directMessageWith reads it. */
export interface ListedChannel {
  channelType?: string;
  archived?: boolean;
  participants?: readonly string[];
}

/** Your open DM with just `pubkey`, as Buzz's directMessageWith (direct-messages/message-person.ts) finds it. */
export function directMessageWith<T extends ListedChannel>(channels: readonly T[] | null | undefined, pubkey: string): T | undefined {
  return (channels ?? []).find((channel) => channel?.channelType === "dm" && !channel.archived &&
    channel.participants?.length === 1 && channel.participants[0] === pubkey);
}

/** An agent's Linear thread: the DM and the thread's root message, the first message sent. */
export interface AgentThread {
  channelId: string;
  rootId: string;
}

/** The chosen agent per community ("<scope>") and each agent's Linear thread ("<scope> <pubkey>"). */
export interface AgentPrefs {
  choice: Record<string, string>;
  threads: Record<string, AgentThread>;
}

/** The chosen agent per community and each agent's Linear thread ({ channelId, rootId }), on this device. */
export function readAgentPrefs(storage: KeyValueStorage | null | undefined): AgentPrefs {
  const value = readStoredJson(AGENT_STORAGE, storage ?? null);
  if (value && typeof value === "object") {
    // Storage boundary: writeAgentPrefs's JSON, whose two fields are copied as they are, unchecked as before.
    const stored = value as Partial<AgentPrefs>;
    return { choice: { ...stored.choice }, threads: { ...stored.threads } };
  }
  return { choice: {}, threads: {} };
}
export function writeAgentPrefs(storage: KeyValueStorage | null | undefined, prefs: AgentPrefs): void {
  writeStored(AGENT_STORAGE, JSON.stringify(prefs), storage ?? null);
}

/** What the Linear page shows, as linear_current_view and the context chip describe it. */
export interface PageView {
  team: { id: string; key: string; name: string } | null;
  view: string;
  search: string;
  selectedIssue: { identifier: string; id: string | null } | null;
}

/** The context chip's words for what the page shows. */
export function viewLabel(view: PageView | null | undefined): string {
  if (!view) return "";
  if (view.selectedIssue) return `Viewing ${view.selectedIssue.identifier}`;
  if (view.search) return `Viewing search “${view.search}”`;
  return `Viewing ${view.team ? view.team.name : "My issues"} ${view.view}`;
}

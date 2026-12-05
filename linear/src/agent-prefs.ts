// Ask agent's choices on this device: whether it is on for a person, the chosen agent per community and its Linear
// thread, and the words for what the page shows.
import type { Agents } from "@buzz/author";
import { isObject } from "./types";

/** Storage as these helpers use it: the window's localStorage, or none. */
export type KeyValueStorage = Pick<Storage, "getItem" | "setItem" | "removeItem">;

/** Ask agent, per person on this device: off until their first click on the Ask agent button, off again from View. */
export const AGENT_BETA_STORAGE = "enrichlayer.linear.agent-beta.v1";
export function readAgentBeta(storage: KeyValueStorage | null | undefined, person: string | undefined): boolean {
  if (!person) return false;
  try {
    const people: unknown = JSON.parse(storage?.getItem(AGENT_BETA_STORAGE) ?? "null");
    return isObject(people) && people[person] === true;
  } catch { return false; }
}
export function writeAgentBeta(storage: KeyValueStorage | null | undefined, person: string | undefined, on: boolean): void {
  if (!person) return;
  try {
    const people: unknown = JSON.parse(storage?.getItem(AGENT_BETA_STORAGE) ?? "null") ?? {};
    if (isObject(people)) {
      if (on) people[person] = true; else delete people[person];
    } else if (on) {
      // A stored value that is not an object takes no property (setting one throws in a module): nothing is written.
      return;
    }
    storage?.setItem(AGENT_BETA_STORAGE, JSON.stringify(people));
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
  const agents = Array.isArray(snapshot?.agents) ? snapshot.agents : [];
  const running = Array.isArray(snapshot?.running) ? new Set(snapshot.running.map((agent) => agent?.pubkey)) : null;
  return agents
    .filter((agent) => typeof agent?.pubkey === "string" && !agent.deleting && !agent.unfinished && (running ? running.has(agent.pubkey) : agent.owner === viewer))
    .sort((a, b) => Number(b.owner === viewer) - Number(a.owner === viewer));
}

/** A channel of Buzz's channel list, as far as the Ask agent code reads it. */
export interface ListedChannel {
  id: string;
  name?: string;
  channelType?: string;
  archived?: boolean;
  participants?: readonly string[];
}

/** Your open DM with just `pubkey`, as Buzz's directMessageWith (direct-messages/message-person.ts) finds it. */
export function directMessageWith<T extends ListedChannel>(channels: readonly (T | null | undefined)[] | null | undefined, pubkey: string): T | undefined {
  return (channels ?? []).find((channel): channel is T => channel?.channelType === "dm" && !channel.archived &&
    channel.participants?.length === 1 && channel.participants[0] === pubkey);
}

/** An agent's Linear thread: the DM and, once it has one, the thread's root message. */
export interface AgentThread {
  channelId: string;
  rootId?: string;
}

/** The chosen agent per community ("<scope>") and each agent's Linear thread ("<scope> <pubkey>"). */
export interface AgentPrefs {
  choice: Record<string, string>;
  threads: Record<string, AgentThread>;
}

/** The chosen agent per community and each agent's Linear thread ({ channelId, rootId }), on this device. */
export function readAgentPrefs(storage: KeyValueStorage | null | undefined): AgentPrefs {
  try {
    const value: unknown = JSON.parse(storage?.getItem(AGENT_STORAGE) ?? "null");
    if (value && typeof value === "object") {
      // Storage boundary: this plugin's own JSON, written by writeAgentPrefs; its fields are copied as they are.
      const stored = value as Partial<AgentPrefs>;
      return { choice: { ...stored.choice }, threads: { ...stored.threads } };
    }
  } catch {}
  return { choice: {}, threads: {} };
}
export function writeAgentPrefs(storage: KeyValueStorage | null | undefined, prefs: AgentPrefs): void {
  try { storage?.setItem(AGENT_STORAGE, JSON.stringify(prefs)); } catch {}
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

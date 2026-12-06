// The Buzz host as Linear reads it: the plugin Context from the vendored SDK (@buzz/author) with the parts the SDK
// does not type yet, from the standard's host types (src/standard/host.ts, each with Buzz's file and line). What stays
// here is Linear's own reading of them, each with its reason.
import type { Agents, Context, Conversation, Navigation } from "@buzz/author";
import type { ComponentProps } from "react";
import { fieldOf } from "./standard/json";
import type {
  AgentInstructions, CardSections, HostConversation, HostMessage, HostPanels, HostTarget, OutgoingMessage, RelaySession, RowSections,
  SidebarSectionRow,
} from "./standard/host";

/** ctx.agents with addInstructions, which Linear calls without a check, as Buzz has had it since Linear's tools came:
 * on a host without it activation fails, as it always has. */
type LinearAgents = Agents & Readonly<{ addInstructions(instructions: AgentInstructions): void }>;
/** ctx.conversation with publish, which the Ask agent tab calls without a check: the tab exists only where Buzz has
 * publish (agent-panel.ts, canAgentPanel). */
type LinearConversation = HostConversation & Readonly<{ publish(session: RelaySession, message: OutgoingMessage): Promise<string> }>;
/** OpenResult, its failure reason read as absent on the other outcomes, so a failure's reason reads without a check. */
type HostOpenResult = Readonly<{ status: "opened" | "cancelled" | "superseded"; reason?: undefined } | { status: "failed"; reason: string }>;
type LinearNavigation = Omit<Navigation, "open"> & Readonly<{ open(target: HostTarget): Promise<HostOpenResult> }>;

/** The plugin Context with the parts above. */
export type HostContext = Omit<Context, "agents" | "conversation" | "navigation" | "panels"> & Readonly<{
  agents: LinearAgents;
  conversation: LinearConversation;
  navigation: LinearNavigation;
  panels: HostPanels;
}>;

/** The props Buzz gives a message accessory (ComposerAccessoryProps). */
export type AccessoryProps = ComponentProps<Parameters<Conversation["registerAccessory"]>[0]["component"]>;
/** A message Buzz hands a message accessory, with tags, which Buzz does not declare: read when an event-shaped
 * message has them. */
export type TaggedMessage = HostMessage & Readonly<{ tags?: readonly (readonly string[])[] }>;

/** Whether a sidebar sections service has registerCard / register: their signatures are Buzz's, unchecked beyond that. */
export const hasRegisterCard = (value: unknown): value is CardSections => typeof fieldOf(value, "registerCard") === "function";
export const hasRegister = <Row extends SidebarSectionRow>(value: unknown): value is RowSections<Row> => typeof fieldOf(value, "register") === "function";

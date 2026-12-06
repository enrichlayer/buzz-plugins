// A standup is a root message in the standups channel whose text has a Today section with something in it; these
// split one into its titled sections, and read a relay event's tags.
import type { ClaimedMessage } from "./standard/shared-slots";
import type { Section, VisibleEvent } from "./types";

/** The check-in form's questions, in the order a standup lists them. */
export const fields = ["Today", "Since last update", "Blockers"];
/** A line that is only a section heading (Markdown heading, bold or italic markers and a colon allowed). */
export const heading = /^\s*(?:#{1,3} )?[*_]{0,3}(Today|Since last update|Yesterday|Blockers):?[*_]{0,3}:?\s*$/i;
/** The whole text of a check-out post. */
export const CHECKED_OUT = "**Checked out**";
/** Whether a section's title is Blockers. */
export const isBlockersTitle = (title: string) => /^blockers$/i.test(title);
/** Whether a Blockers answer says there are none. */
export const saysNoBlockers = (answer: string) => /^(none|no blockers|n\/a)[.!]?$/i.test(answer);

/** The sections of a standup posted in dailyId (an untitled one first, empty ones left out), or undefined when the
 * message is not one: elsewhere, in a thread, forwarded, a diff, for agents, empty, over 100,000 characters, or
 * without a Today section with text. */
export function standupSections(message: ClaimedMessage, dailyId: string | undefined): Section[] | undefined {
  if (!dailyId) return;
  if (message.channelId !== dailyId || message.threadRootId || message.replyParentId ||
      message.forward || message.diff || message.agentEnvelope || message.pluginRequest ||
      message.audience === "agents" || !message.content || message.content.length > 100000) return;
  const parts: Section[] = [{ title: "", lines: [] }];
  for (const line of message.content.split("\n")) {
    const match = heading.exec(line);
    if (match) parts.push({ title: match[1], lines: [] });
    else parts[parts.length - 1].lines.push(line); // parts.at(-1): parts is never empty
  }
  if (!parts.some(p => /^today$/i.test(p.title) && p.lines.some(line => line.trim()))) return;
  return parts.filter(p => p.title || p.lines.some(line => line.trim()));
}

/** A relay event's tags named name. */
export const eventTags = (event: Pick<VisibleEvent, "tags">, name: string) => event.tags.filter((tag) => tag[0] === name);
/** The value of a relay event's first tag named name, or null. */
export const eventTag = (event: Pick<VisibleEvent, "tags">, name: string) => eventTags(event, name)[0]?.[1] ?? null;

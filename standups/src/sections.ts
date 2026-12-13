// A standup is a root message in the standups channel whose text has a Today section with something in it; these
// split one into its titled sections, and read a relay event's tags. A Sprint Focus post (sprint.ts) is never one, even
// when an answer in it has a Today heading: its first line is a "Sprint focus" title or heading.
import type { ClaimedMessage } from "./standard/shared-slots";
import type { Section, VisibleEvent } from "./types";

/** The check-in form's questions, in the order a standup lists them. */
export const fields = ["Today", "Since last update", "Blockers"];
/** A line that is only a section heading (Markdown heading, bold or italic markers and a colon allowed). */
export const heading = /^\s*(?:#{1,3} )?[*_]{0,3}(Today|Since last update|Yesterday|Blockers):?[*_]{0,3}:?\s*$/i;
/** The first line of a check-out post, which the check-out's answers follow (before 1.9.0 its whole text). */
export const CHECKED_OUT = "**Checked out**";
/** Whether a post is a check-out: its first line is CHECKED_OUT. */
export const isCheckOut = (content: string) => content.trimStart().split("\n", 1)[0].trim() === CHECKED_OUT;
/** Whether a section's title is Blockers. */
export const isBlockersTitle = (title: string) => /^blockers$/i.test(title);
/** Whether a Blockers answer says there are none. */
export const saysNoBlockers = (answer: string) => /^(none|no blockers|n\/a)[.!]?$/i.test(answer);

/** A first line that makes a post a Sprint Focus post: a "Sprint focus" title or heading, Markdown or bold allowed. */
const SPRINT_FIRST_LINE = /^\s*(?:#{1,3}\s*)?[*_]{0,3}\s*sprint focus\b/i;
/** Whether a post's text is a Sprint Focus post's (sprint.ts): its first non-empty line is a Sprint focus title or heading. */
export function isSprintFocusContent(content: string): boolean {
  const first = content.split("\n").find((line) => line.trim());
  return !!first && SPRINT_FIRST_LINE.test(first);
}

/** The sections of a standup posted in dailyId (an untitled one first, empty ones left out), or undefined when the
 * message is not one: elsewhere, in a thread, forwarded, a diff, for agents, empty, over 100,000 characters, or
 * without a Today section with text, or a Sprint Focus post. */
export function standupSections(message: ClaimedMessage, dailyId: string | undefined): Section[] | undefined {
  if (!dailyId) return;
  if (message.channelId !== dailyId || message.threadRootId || message.replyParentId ||
      message.forward || message.diff || message.agentEnvelope || message.pluginRequest ||
      message.audience === "agents" || !message.content || message.content.length > 100000 ||
      isSprintFocusContent(message.content)) return;
  const parts: Section[] = [{ title: "", lines: [] }];
  for (const line of message.content.split("\n")) {
    const match = heading.exec(line);
    if (match) parts.push({ title: match[1], lines: [] });
    else parts[parts.length - 1].lines.push(line); // parts.at(-1): parts is never empty
  }
  if (!parts.some(p => /^today$/i.test(p.title) && p.lines.some(line => line.trim()))) return;
  return parts.filter(p => p.title || p.lines.some(line => line.trim()));
}

/** A root post in the standups channel as the roster reads it: a check-out (with its answers' sections when it has a
 * Today answer), a check-in (a first line that is a section heading, and a Today answer), or undefined for neither. */
export function standupPost(content: string, dailyId: string): { checkOut: boolean; parts?: Section[] | undefined } | undefined {
  const parts = standupSections({ channelId: dailyId, content }, dailyId);
  if (isCheckOut(content)) return { checkOut: true, parts };
  if (parts && heading.test(content.trimStart().split("\n", 1)[0])) return { checkOut: false, parts };
}

/** The text the form posts: each answered question under its bold title, after CHECKED_OUT for a check-out. */
export function standupText(values: readonly string[], checkOut: boolean): string {
  const answers = fields.flatMap((title, i) => values[i]?.trim() ? ["**" + title + "**\n" + values[i].trim()] : []);
  return (checkOut ? [CHECKED_OUT, ...answers] : answers).join("\n\n");
}

/** A posted check-in's or check-out's answers for the form, in the order of fields (Yesterday as Since last update);
 * text before the first heading (the check-out line) is left out. */
export function formValues(content: string): string[] {
  const answers: string[][] = fields.map(() => []);
  let at = -1;
  for (const line of content.split("\n")) {
    const match = heading.exec(line);
    if (match) at = /^today$/i.test(match[1]) ? 0 : isBlockersTitle(match[1]) ? 2 : 1;
    else if (at >= 0) answers[at].push(line);
  }
  return answers.map(lines => lines.join("\n").trim());
}

/** A relay event's tags named name. */
export const eventTags = (event: Pick<VisibleEvent, "tags">, name: string) => event.tags.filter((tag) => tag[0] === name);
/** The value of a relay event's first tag named name, or null. */
export const eventTag = (event: Pick<VisibleEvent, "tags">, name: string) => eventTags(event, name)[0]?.[1] ?? null;

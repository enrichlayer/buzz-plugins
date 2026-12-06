// Intercom conversation links read as "Intercom #<id>" in messages: Buzz keeps its own anchor, destination, click
// and hover; unfurl only gives the link its text (registerLink). Nothing is fetched. The rules are the ones Standups
// uses for its cards (standups/src/short-links.ts), kept here so each plugin stands alone.

/** Intercom's app hosts: app.intercom.com and its EU and Australian regions. */
const INTERCOM_HOST = /^app(?:\.(?:eu|au))?\.intercom\.com$/;
/**
 * The paths of an Intercom conversation, its id last: /a/inbox/<app>/inbox[/shared/all, /view/<n>, /admin/<n>, ...]/
 * conversation/<id>, /a/apps/<app>/conversations/<id>, and the older /a/apps/<app>/inbox/.../conversation(s)/<id>.
 */
const INTERCOM_CONVERSATION =
  /^\/a\/(?:inbox\/[^/]+\/inbox(?:\/[^/]+){0,2}\/conversation|apps\/[^/]+\/conversations|apps\/[^/]+\/inbox(?:\/[^/]+){0,3}\/conversations?)\/(\d+)\/?$/;

/** The id of the Intercom conversation `value` links to (https, an Intercom app host, a conversation path), or null. */
export function intercomConversationId(value: unknown): string | null {
  if (typeof value !== "string") return null;
  let url;
  try {
    url = new URL(value);
  } catch {
    return null;
  }
  if (url.protocol !== "https:" || !INTERCOM_HOST.test(url.hostname)) return null;
  return INTERCOM_CONVERSATION.exec(url.pathname)?.[1] ?? null;
}

/** The text an Intercom conversation link reads as, or the link itself for any other URL. */
export function intercomLinkText(url: string): string {
  const id = intercomConversationId(url);
  return id === null ? url : "Intercom #" + id;
}

// Links that open a message in its Buzz thread: a buzz://message fallback href, and a plain click that asks Buzz to
// reveal the message instead.
import type { MouseEvent } from "react";
import { navigationFailure } from "./choice";
import type { CodingSession, HostContext } from "./host";
import { errorText } from "./standard/errors";

/** A link that opens a message in its thread: its fallback href and the click that asks Buzz to reveal it. */
export type MessageLinkProps = { href: string; onClick: (event: MouseEvent<HTMLAnchorElement>) => void };
export type MessageLink = (messageId: string) => MessageLinkProps;

/** A primary-button click with no modifier key; any other click keeps the link's own behaviour. */
export function isPlainClick(event: MouseEvent<HTMLAnchorElement>): boolean {
  return !(event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey);
}

/** The fallback href of a link to a message in its thread. */
export function messageHref(channelId: string, messageId: string, root: string): string {
  return "buzz://message/?" + new URLSearchParams({ channel: channelId, id: messageId, thread: root });
}

// In a covering mobile dock, reveal the destination in chat. On desktop the work panel can stay beside it.
export function workMessageLink(ctx: HostContext, { session, scope, channelId, root, messageId, close, setOpenError, keepDetails = false }: {
  session: CodingSession; scope: string | undefined; channelId: string; root: string; messageId: string; close?: (() => void) | undefined;
  setOpenError: (error: string) => void; keepDetails?: boolean;
}): MessageLinkProps {
  async function open(event: MouseEvent<HTMLAnchorElement>) {
    if (!isPlainClick(event)) return;
    event.preventDefault();
    setOpenError("");
    try {
      const current = ctx.relay.snapshot();
      // A scope always names its viewer, so a session without one fails the scope check as well.
      if (current.status !== "ready" || current.session !== session || current.scope !== scope || !session.viewer ||
        !scope?.endsWith(":" + session.viewer)) throw new Error("Reconnect to this community to open the message.");
      const dock = event.currentTarget.closest("[data-panel-dock]");
      const covering = Boolean(dock && window.getComputedStyle(dock).position === "absolute");
      if (covering) close?.();
      const result = await ctx.navigation.open({ version: 1, kind: "conversation",
        scope: { communityOrigin: scope.slice(0, -(session.viewer.length + 1)), viewer: session.viewer },
        channelId, messageId, threadRootId: root, context: "channel",
        ...(keepDetails && !covering ? { detail: { target: "enrichlayer.coding:work-details", rootId: root } } : {}) });
      if (result?.status !== "opened") throw new Error(navigationFailure(result?.reason, "Buzz could not open this message in its thread."));
    } catch (cause) { setOpenError(errorText(cause)); }
  }
  return { href: messageHref(channelId, messageId, root), onClick: open };
}


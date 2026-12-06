// What every Coding controls view shares, made once in apply: the host's React and services, the relay connection
// as a hook, the icon on its cards and the thread reads its panels make. Each view module takes this object.
import type * as ReactNamespace from "react";
import type { ReactElement, RefObject } from "react";
import type { CodingSession, HostContext, HostRelaySnapshot, ThreadReader, ThreadSnapshot } from "./host";
import { loadingPrompts, messageSession, watchPromptChannel, type PromptChannelState } from "./watch";

/** The thread reader a component owns, and its latest snapshot. */
export type ThreadRead = { snapshot: ThreadSnapshot | null; reader: RefObject<ThreadReader | null> };

export type CodingRuntime = Readonly<{
  ctx: HostContext;
  React: typeof ReactNamespace;
  h: typeof ReactNamespace.createElement;
  /** The relay's connection, as a hook: messageSession on the plugin's React and relay. */
  useConnection(): HostRelaySnapshot;
  CodingIcon(): ReactElement;
  /** Reads one message of a thread (exact) or the thread itself, as long as the component is mounted. */
  useThreadRead(session: CodingSession, channelId: string, messageId: string | null | undefined, exact: boolean): ThreadRead;
  /** The channel's shared prompts, read with a session: loading again whenever the session or channel changes. */
  usePromptChannel(session: CodingSession | null, channelId: string): PromptChannelState;
}>;

/** The session of a ready connection, else null. */
export function readySession(connection: HostRelaySnapshot): CodingSession | null {
  return connection.status === "ready" ? connection.session : null;
}

/** The key that remounts a message's view when the connection changes. */
export function connectionKey(connection: HostRelaySnapshot, messageId: string): string {
  return `${connection.scope}:${connection.generation}:${messageId}`;
}

export function createRuntime(ctx: HostContext): CodingRuntime {
  const React = ctx.react;
  const h = React.createElement;

  function CodingIcon() {
    return h("svg", { viewBox: "0 0 24 24", width: 18, height: 18, fill: "none",
      stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round", strokeLinejoin: "round",
      "aria-hidden": true, focusable: false, style: { display: "inline-block", verticalAlign: "-.15em", marginInlineEnd: 8 } },
      h("path", { d: "m4 6 6 6-6 6m9 0h7" }));
  }

  // Exact reads let the host reconcile the author's edits and deletions,
  // even when the plan's original message has scrolled out of thread history.
  function useThreadRead(session: CodingSession, channelId: string, messageId: string | null | undefined, exact: boolean): ThreadRead {
    const [snapshot, setSnapshot] = React.useState<ThreadSnapshot | null>(null);
    const reader = React.useRef<ThreadReader | null>(null);
    React.useEffect(() => {
      if (!messageId) return;
      const view = session.thread(channelId, messageId, { exact });
      reader.current = view;
      const update = () => setSnapshot(view.snapshot());
      const stop = view.subscribe(update);
      update();
      void view.refresh().catch(() => {});
      return () => { stop(); reader.current = null; view.dispose(); };
    }, [session, channelId, messageId, exact]);
    return { snapshot, reader };
  }

  function usePromptChannel(session: CodingSession | null, channelId: string): PromptChannelState {
    const [channel, setChannel] = React.useState(loadingPrompts);
    React.useEffect(() => {
      setChannel(loadingPrompts);
      if (session) return watchPromptChannel(session, channelId, setChannel);
    }, [session, channelId]);
    return channel;
  }

  return {
    ctx, React, h, CodingIcon, useThreadRead, usePromptChannel,
    useConnection: () => messageSession({ react: React, service: ctx.relay }),
  };
}

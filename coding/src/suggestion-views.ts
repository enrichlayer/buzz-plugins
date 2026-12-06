// Prompt suggestions: the agent's suggestions message, and the composer tool that adds a suggested prompt to the draft.
import type { KeyboardEvent } from "react";
import BUZZ_COMPONENT_CSS from "../../shared/buzz-components.css?raw";
import { isHex64 } from "./constants";
import type { ChannelRow, CodingSession, MessageProps, ToolProps } from "./host";
import { readySession, type CodingRuntime } from "./runtime";
import { CHOICE_CSS } from "./styles";
import { latestPromptSuggestions, suggestionFooter, type SuggestionSource } from "./suggestions";

/** Whether a pubkey is an agent this viewer knows: by its profile, or among the agents it can choose. */
export function knownAgent(session: CodingSession, pubkey: string | undefined): boolean {
  if (!isHex64(pubkey)) return false;
  if (session.profiles?.snapshot()?.get(pubkey)?.isAgent) return true;
  const identities = session.agentChoices?.snapshot()?.identities ?? [];
  return identities.some((identity) => (identity.pubkey ?? identity.agent?.pubkey) === pubkey);
}

function suggestionSource(session: CodingSession, messages: readonly ChannelRow[]) {
  return latestPromptSuggestions(messages.map((message) => ({
    ...message,
    author: session.profiles?.snapshot()?.get(message.authorId)?.name ?? "agent",
  })), (pubkey) => knownAgent(session, pubkey));
}

export function createSuggestionViews({ React, h, useConnection }: CodingRuntime) {
  function SuggestionMessage({ message }: MessageProps) {
    const session = readySession(useConnection());
    const content = message.sourceContent ?? message.content;
    const known = session ? knownAgent(session, message.authorId) : false;
    return h("article", { "data-el-choice": "" },
      h("style", null, CHOICE_CSS + BUZZ_COMPONENT_CSS),
      h("div", { className: "el-choice-title", style: { whiteSpace: "pre-wrap" } },
        suggestionFooter(content, known)));
  }

  function SuggestionButtons({ source, disabled, insertText, focus }: Pick<ToolProps, "disabled" | "insertText" | "focus"> & { source: SuggestionSource }) {
    const [dismissed, setDismissed] = React.useState(false);
    React.useEffect(() => setDismissed(false), [source.messageId]);
    if (dismissed) return null;
    return h("fieldset", {
      className: "el-prompt-suggestions",
      "aria-label": "Suggested prompts to add to your draft",
      disabled,
      onKeyDown: (event: KeyboardEvent<HTMLFieldSetElement>) => {
        if (event.key === "Escape") {
          event.preventDefault();
          event.stopPropagation();
          setDismissed(true);
          focus();
        }
      },
    },
      h("span", null, `Add to your draft · ${source.author}`),
      source.suggestions.map((suggestion) => h("button", {
        key: suggestion.prompt,
        type: "button",
        title: suggestion.prompt,
        disabled,
        onClick: () => {
          // The host inserts at the caret in one undoable edit. It does not
          // replace the draft, resolve recipients or send the message.
          if (insertText(suggestion.prompt)) {
            setDismissed(true);
            focus();
          }
        },
      }, suggestion.label)),
      h("button", { type: "button", "aria-label": "Dismiss suggestions", disabled,
        onClick: () => { setDismissed(true); focus(); } }, "Dismiss"));
  }

  const EMPTY_PROFILES = new Map<string, never>();
  const EMPTY_AGENT_CHOICES = Object.freeze({ identities: Object.freeze([]) });
  const emptyProfiles = () => EMPTY_PROFILES;
  const emptyAgentChoices = () => EMPTY_AGENT_CHOICES;
  function useSuggestionProfiles(session: CodingSession) {
    React.useSyncExternalStore(
      session.profiles?.subscribe ?? (() => () => {}),
      session.profiles?.snapshot ?? emptyProfiles,
      session.profiles?.snapshot ?? emptyProfiles,
    );
    React.useSyncExternalStore(
      session.agentChoices?.subscribe ?? (() => () => {}),
      session.agentChoices?.snapshot ?? emptyAgentChoices,
      session.agentChoices?.snapshot ?? emptyAgentChoices,
    );
  }

  function ChannelSuggestionTool(props: ToolProps) {
    const { session, channelId } = props;
    useSuggestionProfiles(session);
    const window = React.useSyncExternalStore(
      (listener) => session.channels.subscribeWindow(channelId, listener),
      () => session.channels.window(channelId),
      () => session.channels.window(channelId),
    );
    React.useEffect(() => { session.channels.ensure(channelId); }, [session, channelId]);
    const source = suggestionSource(session, window.rows ?? []);
    return source ? h(SuggestionButtons, { ...props, source }) : null;
  }

  function ThreadSuggestionTool(props: ToolProps & { threadRootId: string }) {
    const { session, channelId, threadRootId } = props;
    useSuggestionProfiles(session);
    const thread = React.useMemo(() => session.thread(channelId, threadRootId), [session, channelId, threadRootId]);
    const snapshot = React.useSyncExternalStore(thread.subscribe, thread.snapshot, thread.snapshot);
    React.useEffect(() => {
      void thread.refresh();
      return () => thread.dispose();
    }, [thread]);
    const source = suggestionSource(session, [snapshot.root, ...(snapshot.replies ?? [])].filter((row): row is ChannelRow => Boolean(row)));
    return source ? h(SuggestionButtons, { ...props, source }) : null;
  }

  function SuggestionTool(props: ToolProps) {
    return h("div", { "data-el-choice": "" },
      h("style", null, CHOICE_CSS + BUZZ_COMPONENT_CSS),
      // React copies the props it is given, so passing a copy that says the thread is there changes nothing.
      props.threadRootId ? h(ThreadSuggestionTool, { ...props, threadRootId: props.threadRootId }) : h(ChannelSuggestionTool, props));
  }

  return { SuggestionMessage, SuggestionTool };
}

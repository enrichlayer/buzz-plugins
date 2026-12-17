// "Was this answer helpful?" under an agent's answer. Buzz draws the message itself; this adds one line below it.
import type { ComposerAccessoryProps, Context } from "@buzz/author";
import type { ReactNode } from "react";
import type { Helper } from "./helper";
import { answerMarker, type AnswerMarker } from "./marker";
import { MAX_NOTE_LENGTH, type Choice, type Ratings } from "./ratings";
import type { HostMessage, PluginUi } from "./standard/host";

const STARS = [1, 2, 3, 4, 5];
/** Tabler's star, from the icon set Buzz draws with. */
const STAR = "M12 17.75l-6.172 3.245l1.179 -6.873l-5 -4.867l6.9 -1l3.086 -6.253l3.086 6.253l6.9 1l-5 4.867l1.179 6.873z";

type Controls = Readonly<{ ui: Pick<PluginUi, "Button" | "Input"> | null; helper: Helper; ratings: Ratings }>;
type ActionProps = Readonly<{ label?: string; onClick?: () => void; type?: "button" | "submit"; children: ReactNode }>;
type CardProps = Readonly<{ message: HostMessage; marker: AnswerMarker; community: string; rater: string }>;

export function createCard(ctx: Context, { ui, helper, ratings }: Controls) {
  const React = ctx.react;

  /** Buzz's button, or a plain one without it. Its name is its text, or label for an icon. */
  function Action({ label, onClick, type = "button", children }: ActionProps) {
    return ui
      ? <ui.Button variant="ghost" size="sm" type={type} aria-label={label} onClick={onClick}>{children}</ui.Button>
      : <button type={type} aria-label={label} onClick={onClick}>{children}</button>;
  }

  function Card({ message, marker, community, rater }: CardProps) {
    const state = React.useSyncExternalStore(ratings.subscribe, () => ratings.get(rater, message.id));
    const [noteOpen, setNoteOpen] = React.useState(false);
    const [draft, setDraft] = React.useState(state?.note ?? "");
    const question = React.useId();
    const sending = state?.status === "sending";
    const send = (choice: Choice) => void ratings.send(rater, message.id, choice, ({ rating, note }) => helper.send(community, {
      message_id: message.id,
      channel_id: message.channelId,
      thread_id: message.threadRootId ?? null,
      agent_id: message.authorId,
      prompt_version: marker.promptVersion,
      model: marker.model,
      tools_called: marker.tools,
      rating,
      rater_pubkey: rater,
      note,
      created_at: new Date().toISOString(),
    }));

    return (
      <div data-el-helpful="">
        <div className="el-helpful-line">
          <span id={question}>Was this answer helpful?</span>
          <span className="el-helpful-stars" role="group" aria-labelledby={question}>
            {STARS.map((star) => (
              <Action key={star} label={`${star} out of 5 stars${state?.rating === star ? ", your rating" : ""}`} onClick={() => send({ rating: star, note: state?.note ?? null })}>
                <svg className="el-helpful-star" data-filled={state && star <= state.rating ? "" : undefined} viewBox="0 0 24 24" aria-hidden="true"><path d={STAR} /></svg>
              </Action>
            ))}
          </span>
          <span role="status">{sending ? "Sending…" : state?.status === "sent" ? "Rating sent" : ""}</span>
          {state && <Action onClick={() => setNoteOpen(!noteOpen)}>{noteOpen ? "Close note" : state.note ? "Edit note" : "Add a note"}</Action>}
        </div>
        {state?.status === "failed" && (
          <div className="el-helpful-line">
            <span role="alert" className="el-helpful-error">{`Rating not sent: ${state.error ?? ""}`}</span>
            <Action onClick={() => send(state)}>Retry</Action>
          </div>
        )}
        {state && noteOpen && (
          <form className="el-helpful-note" onSubmit={(event) => { event.preventDefault(); send({ rating: state.rating, note: draft.trim() || null }); }}>
            {ui
              ? <ui.Input value={draft} onValueChange={setDraft} maxLength={MAX_NOTE_LENGTH} placeholder="What was good or missing?" aria-label="Note about this answer (optional)" />
              : <input value={draft} onChange={(event) => setDraft(event.target.value)} maxLength={MAX_NOTE_LENGTH} placeholder="What was good or missing?" aria-label="Note about this answer (optional)" />}
            <Action type="submit">Send note</Action>
          </form>
        )}
      </div>
    );
  }

  function Rateable(props: CardProps) {
    const { community } = props;
    const configured = React.useSyncExternalStore(helper.subscribe, () => helper.configured(community));
    React.useEffect(() => { void helper.check(community); }, [community]);
    return configured ? <Card {...props} /> : null;
  }

  /** The card for an agent's answer by someone else, in the community on screen; nothing for any other message. */
  function Accessory({ message: shown, scope }: ComposerAccessoryProps) {
    const message: HostMessage | undefined = shown;
    const content = message && !message.diff && !message.pluginRequest && message.audience !== "agents" ? message.content : "";
    const marker = React.useMemo(() => answerMarker(content), [content]);
    if (!message || !marker) return null;
    const { origin, viewer, scope: current } = ctx.relay.snapshot();
    if (!origin || !viewer || current !== scope || message.authorId === viewer) return null;
    return <Rateable message={message} marker={marker} community={origin} rater={viewer} />;
  }

  /** A failure while drawing the card leaves the message as Buzz drew it. */
  return class AnswerRating extends React.Component<ComposerAccessoryProps, { failed: boolean }> {
    override state = { failed: false };
    static getDerivedStateFromError() { return { failed: true }; }
    override render() { return this.state.failed ? null : <Accessory {...this.props} />; }
  };
}

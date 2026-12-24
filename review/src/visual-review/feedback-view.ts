// The visual feedback controls: finding responses, pins on a frame and the feedback summary, on the host's React.
import type { Context } from "@buzz/author";
import type { ChangeEvent, ReactNode } from "react";
import { DISPOSITIONS, PIN_KINDS, emptyVisualFeedback, findingKey, isDisposition, isPinKind, validDeferral } from "./feedback";
import { frameKey, frameTitle } from "./protocol";
import type { createChoiceList } from "../standard/choice-list";
import type {
  Disposition, FeedbackAction, FeedbackSubmission, FeedbackVerdict, FindingResponse, FrameDraft, PinKind, ResolvedShot,
  ShotFinding, VisualDrafts, VisualFeedback,
} from "./types";

/** Buzz's React (ctx.react). */
export type ReactApi = Context["react"];
/** One choice from a list, drawn with Buzz's Select where the host has it. */
export type ChoiceListView = ReturnType<typeof createChoiceList>;
/** A relay media URL as the page can show it, or null. */
export type MediaResolver = (url: string) => string | null;
/** Saves feedback as a draft or submission; resolves to the queued event's id, or nothing when it was not queued. */
export type PublishFeedback = (action: FeedbackAction, value: VisualFeedback) => Promise<string | null | undefined>;

/** One reviewer's feedback on a run: the saved value, the local edit, and saving it (useFeedback). */
export type FeedbackControls = Readonly<{
  value: VisualFeedback;
  edit(next: VisualFeedback): void;
  persist(action: FeedbackAction): Promise<void>;
  busy: boolean;
  local: VisualFeedback | null;
  message: string;
  saved: FeedbackSubmission | null | undefined;
}>;

const FEEDBACK_VERDICTS: readonly FeedbackVerdict[] = ["comment", "approve", "request-changes"];
const isFeedbackVerdict = (value: string): value is FeedbackVerdict => FEEDBACK_VERDICTS.some((verdict) => verdict === value);
/** The feedback kept in the drafts under a run's key (frame drafts never use that key). */
const feedbackDraft = (value: FrameDraft | VisualFeedback | undefined): VisualFeedback | null =>
  value && "kind" in value ? value : null;

export function createFeedbackControls(React: ReactApi, ChoiceList: ChoiceListView) {
  const { createElement: h, useEffect, useRef, useState } = React;
  const button = (label: ReactNode, onClick: () => void, props: Readonly<{ disabled?: boolean; "data-el-button"?: string }> = {}) => h("button", { type: "button", "data-el-button": "outline", onClick, ...props }, label);
  function useFeedback(saved: FeedbackSubmission | null | undefined, onPublish: PublishFeedback | undefined, drafts: VisualDrafts | undefined, runId: string): FeedbackControls {
    const draftKey = "visual-feedback/" + runId;
    const [local, setLocal] = useState(() => feedbackDraft(drafts?.get(draftKey)));
    const [busy, setBusy] = useState(false);
    const [message, setMessage] = useState("");
    const pending = useRef(false);
    const value = local ?? saved?.feedback ?? emptyVisualFeedback();
    function edit(next: VisualFeedback) {
      setLocal(next);
      drafts?.set(draftKey, next);
      setMessage("");
    }
    async function persist(action: FeedbackAction) {
      if (pending.current || !onPublish) return;
      pending.current = true;
      setBusy(true);
      setMessage("");
      try {
        const id = await onPublish(action, value);
        if (!id) throw new Error("The feedback could not be queued. Your edits are available here.");
        setMessage(action === "submit" ? "Feedback queued for submission." : "Feedback draft queued.");
      } catch (error) {
        setMessage(error instanceof Error ? error.message : String(error));
      } finally {
        pending.current = false;
        setBusy(false);
      }
    }
    useEffect(() => {
      if (local && saved && JSON.stringify(local) === JSON.stringify(saved.feedback)) {
        drafts?.delete(draftKey);
        setLocal(null);
      }
    }, [saved?.id, local, drafts, draftKey]);
    return { value, edit, persist, busy, local, message, saved };
  }
  function FindingCrop({ shot, finding, media }: { shot: ResolvedShot; finding: ShotFinding; media: MediaResolver }) {
    const [full, setFull] = useState(false);
    const region = finding.region;
    const width = shot.after.width, height = shot.after.height;
    const src = shot.afterMedia?.status === "available" && media(shot.afterMedia.url);
    if (!region || !width || !height || !src) return null;
    const { x, y, width: w, height: hgt } = region;
    const paddedW = Math.min(width, Math.max(w * 2, Math.min(160, width)));
    const paddedH = Math.min(height, Math.max(hgt * 2, Math.min(100, height)));
    const cw = full ? width : paddedW, ch = full ? height : paddedH;
    const left = full ? 0 : Math.max(0, Math.min(width - cw, x + w / 2 - cw / 2));
    const top = full ? 0 : Math.max(0, Math.min(height - ch, y + hgt / 2 - ch / 2));
    return h(
      "figure",
      { className: "el-finding-crop" },
      h(
        "div",
        { className: "el-crop-window", style: { aspectRatio: cw + "/" + ch } },
        h("img", { src, alt: full ? "Full frame with finding outlined" : "Crop around finding", loading: "lazy", style: {
          width: width / cw * 100 + "%",
          height: height / ch * 100 + "%",
          left: -left / cw * 100 + "%",
          top: -top / ch * 100 + "%"
        } }),
        h("span", { "aria-hidden": true, style: {
          left: (x - left) / cw * 100 + "%",
          top: (y - top) / ch * 100 + "%",
          width: w / cw * 100 + "%",
          height: hgt / ch * 100 + "%"
        } })
      ),
      button(full ? "Show finding crop" : "Show full frame", () => setFull(!full))
    );
  }
  type FindingProps = {
    finding: ShotFinding;
    index: number;
    shot: ResolvedShot;
    controls: FeedbackControls;
    canEdit: boolean;
    media: MediaResolver;
    answer: FindingResponse | undefined;
  };
  function Finding({ finding, index, shot, controls, canEdit, media, answer }: FindingProps) {
    const [editing, setEditing] = useState(false);
    const [disposition, setDisposition] = useState<Disposition>("agree");
    const [note, setNote] = useState("");
    const [error, setError] = useState("");
    const form = useRef<HTMLFormElement>(null);
    // Opening the form puts focus on its first field, whichever control draws the list.
    useEffect(() => {
      if (editing) form.current?.querySelector<HTMLElement>("select, [role=combobox]")?.focus();
    }, [editing]);
    function save(remove: boolean) {
      if (!remove && disposition === "override" && !validDeferral(note)) {
        setError("Enter a Linear issue and a rationale of at least five characters.");
        return;
      }
      const key = findingKey(shot.frame, index);
      const next = controls.value.findingResponses.filter((f) => findingKey(f.frame, f.findingIndex) !== key);
      if (!remove) next.push({
        ...shot.shotId ? { shotId: shot.shotId } : {},
        frame: shot.frame,
        findingIndex: index,
        disposition,
        ...note.trim() ? { note: note.trim() } : {}
      });
      controls.edit({ ...controls.value, findingResponses: next });
      setEditing(false);
      setError("");
    }
    return h(
      "li",
      { "data-severity": finding.severity, "data-finding": "", "data-unanswered": !answer, tabIndex: -1 },
      h("strong", null, finding.severity[0].toUpperCase() + finding.severity.slice(1) + ": "),
      finding.description,
      finding.dimension && " (" + finding.dimension + ")",
      h(FindingCrop, { shot, finding, media }),
      answer && h("p", null, DISPOSITIONS[answer.disposition], answer.note && " · " + answer.note),
      canEdit && !editing && button(answer ? "Edit response" : "Respond to finding", () => {
        setDisposition(answer?.disposition ?? "agree");
        setNote(answer?.note ?? "");
        setError("");
        setEditing(true);
      }, { disabled: controls.busy }),
      canEdit && editing && h(
        "form",
        { ref: form, className: "el-visual-form", onSubmit: (e) => {
          e.preventDefault();
          save(false);
        } },
        h("label", null, "Finding response", h(ChoiceList, {
          label: "Finding response",
          captioned: true,
          value: disposition,
          onValueChange: (next) => {
            // The options are the dispositions.
            if (isDisposition(next)) setDisposition(next);
            setError("");
          },
          options: Object.entries(DISPOSITIONS).map(([value, label]) => ({ value, label }))
        })),
        h("label", null, disposition === "override" ? "Linear issue and rationale" : "Response note", h("textarea", {
          maxLength: 4e3,
          required: disposition === "override",
          value: note,
          onChange: (e: ChangeEvent<HTMLTextAreaElement>) => setNote(e.target.value)
        })),
        error && h("p", { role: "alert" }, error),
        h(
          "div",
          { className: "el-visual-row" },
          h("button", { type: "submit", "data-el-button": "primary", disabled: controls.busy }, "Keep response"),
          answer && button("Clear response", () => save(true)),
          button("Cancel", () => setEditing(false))
        )
      )
    );
  }
  /** The arrow keys' pin moves, as [across, down]. */
  const pinSteps = (step: number): Partial<Record<string, readonly [number, number]>> =>
    ({ ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] });
  function PinEditor({ shot, media, controls, canEdit }: { shot: ResolvedShot; media: MediaResolver; controls: FeedbackControls; canEdit: boolean }) {
    const [placing, setPlacing] = useState(false);
    const [spot, setSpot] = useState({ x: 0.5, y: 0.5 });
    const [kind, setKind] = useState<PinKind>("fix"), [comment, setComment] = useState("");
    const src = shot.afterMedia?.status === "available" && media(shot.afterMedia.url);
    const pins = controls.value.pins.filter((p) => frameKey(p.frame) === frameKey(shot.frame));
    if (!src) return null;
    function add() {
      const id = "pin_" + globalThis.crypto.randomUUID();
      const entry = { ...shot.shotId ? { shotId: shot.shotId } : {}, frame: shot.frame, region: spot, id, kind, comment: comment.trim() };
      controls.edit({ ...controls.value, pins: [...controls.value.pins, entry] });
      setPlacing(false);
      setComment("");
    }
    return h(
      "div",
      { className: "el-pin-editor" },
      canEdit && !placing && button("Pin feedback on image", () => {
        setSpot({ x: 0.5, y: 0.5 });
        setPlacing(true);
      }, { disabled: controls.busy }),
      (placing || pins.length > 0) && h(
        "div",
        { className: "el-pin-canvas" },
        h("img", { src, alt: "Pin positions on " + frameTitle(shot.frame) }),
        placing && h("button", {
          type: "button",
          "aria-label": "Place pin on image; use arrow keys to adjust",
          className: "el-pin-target",
          autoFocus: true,
          onClick: (e) => {
            if (!e.detail) return;
            const bounds = e.currentTarget.getBoundingClientRect();
            if (bounds.width && bounds.height) setSpot({ x: Math.max(0, Math.min(1, (e.clientX - bounds.left) / bounds.width)), y: Math.max(0, Math.min(1, (e.clientY - bounds.top) / bounds.height)) });
          },
          onKeyDown: (e) => {
            const step = e.shiftKey ? 0.1 : 0.01;
            const delta = pinSteps(step)[e.key];
            if (delta) {
              e.preventDefault();
              setSpot((p) => ({ x: Math.max(0, Math.min(1, p.x + delta[0])), y: Math.max(0, Math.min(1, p.y + delta[1])) }));
            }
          }
        }),
        [...pins.map((p, i) => ({ ...p.region, label: String(i + 1) })), ...placing ? [{ ...spot, label: "+" }] : []].map((p, i) => h("span", { key: i, className: "el-pin-marker", "aria-hidden": true, style: { left: p.x * 100 + "%", top: p.y * 100 + "%" } }, p.label))
      ),
      pins.length > 0 && h("ol", null, pins.map((p) => h(
        "li",
        { key: p.id },
        p.kind + " · " + p.comment,
        " ",
        canEdit && button("Remove pin", () => controls.edit({ ...controls.value, pins: controls.value.pins.filter((other) => other.id !== p.id) }), { disabled: controls.busy })
      ))),
      placing && canEdit && h(
        "form",
        { className: "el-visual-form", onSubmit: (e) => {
          e.preventDefault();
          if (comment.trim()) add();
        } },
        h("output", { "aria-live": "polite" }, "Position " + Math.round(spot.x * 100) + "% across, " + Math.round(spot.y * 100) + "% down"),
        h("label", null, "Pin type", h(ChoiceList, { label: "Pin type", captioned: true, value: kind, onValueChange: (next) => {
          // The options are the pin kinds.
          if (isPinKind(next)) setKind(next);
        }, options: PIN_KINDS.map((k) => ({ value: k, label: k })) })),
        h("label", null, "Pin comment", h("textarea", { value: comment, required: true, maxLength: 4e3, onChange: (e: ChangeEvent<HTMLTextAreaElement>) => setComment(e.target.value) })),
        h(
          "div",
          { className: "el-visual-row" },
          h("button", { type: "submit", "data-el-button": "primary", disabled: !comment.trim() || controls.busy }, "Keep pin"),
          button("Cancel", () => setPlacing(false))
        )
      )
    );
  }
  type SummaryProps = { controls: FeedbackControls; unanswered: number; canEdit: boolean; submissions: readonly FeedbackSubmission[] };
  function FeedbackSummary({ controls, unanswered, canEdit, submissions }: SummaryProps) {
    const [confirm, setConfirm] = useState(false);
    const { value } = controls;
    return h(
      "section",
      { className: "el-feedback-summary", "aria-label": "Visual feedback submission" },
      h("h3", { "data-el-section-title": "" }, "Visual feedback"),
      submissions.length > 0 && h(
        "details",
        null,
        h("summary", null, "Reviewer feedback (" + submissions.length + ")"),
        submissions.map((row) => h(
          "details",
          { key: row.id },
          h("summary", null, row.signer.slice(0, 12) + " · " + row.action + " · " + row.feedback.verdict),
          row.action === "submit" && h("small", null, "Submission ", h("code", null, row.id)),
          h("p", null, row.feedback.summary),
          h(
            "ul",
            null,
            row.feedback.findingResponses.map((f) => h(
              "li",
              { key: findingKey(f.frame, f.findingIndex) },
              frameTitle(f.frame),
              " · Finding ",
              f.findingIndex + 1,
              " · ",
              DISPOSITIONS[f.disposition],
              f.note && " · " + f.note
            )),
            row.feedback.pins.map((p) => h("li", { key: p.id }, frameTitle(p.frame), " · ", p.kind, " · ", p.comment))
          )
        ))
      ),
      canEdit && h(
        React.Fragment,
        null,
        h("label", null, "Evidence verdict", h(ChoiceList, {
          label: "Evidence verdict",
          captioned: true,
          disabled: controls.busy,
          value: value.verdict,
          onValueChange: (next) => {
            // The options are the feedback verdicts.
            if (isFeedbackVerdict(next)) controls.edit({ ...value, verdict: next });
          },
          options: FEEDBACK_VERDICTS.map((v) => ({ value: v, label: { comment: "Comment", approve: "Approve evidence", "request-changes": "Request changes" }[v] }))
        })),
        h("label", null, "Feedback summary", h("textarea", { value: value.summary, maxLength: 4e3, disabled: controls.busy, onChange: (e: ChangeEvent<HTMLTextAreaElement>) => controls.edit({ ...value, summary: e.target.value }) })),
        h(
          "div",
          { className: "el-visual-row" },
          button("Save shared draft", () => controls.persist("draft"), { disabled: controls.busy || !controls.local }),
          button("Submit feedback", () => unanswered ? setConfirm(true) : controls.persist("submit"), { disabled: controls.busy, "data-el-button": "primary" })
        ),
        confirm && h(
          "div",
          { role: "group", "aria-label": "Partial feedback" },
          h("p", null, unanswered + " findings still need a response."),
          button("Submit with unanswered findings", () => {
            setConfirm(false);
            controls.persist("submit");
          }),
          button("Keep reviewing", () => setConfirm(false))
        ),
        h("p", { role: "status" }, controls.message || (controls.local ? "Unsaved visual feedback" : controls.saved?.action === "submit" ? "Feedback submitted" : controls.saved ? "Feedback draft saved" : ""))
      )
    );
  }
  return { useFeedback, Finding, PinEditor, FeedbackSummary };
}

const VERDICT_TEXT = { APPROVE: "Approve", NEEDS_WORK: "Needs work", BLOCKER: "Blocker" };
const DELTA_TEXT = { "exact-match": "exact match", "noise-candidate": "noise candidate", changed: "changed", unknown: "unknown" };
const STATE_TEXT = { accepted: "accepted", rejected: "rejected", pending: "pending" };
const plural = (count, one, many = `${one}s`) => `${count} ${count === 1 ? one : many}`;
function verdictText(verdict) {
  return VERDICT_TEXT[verdict] ?? "No verdict";
}
function createVisualReview(React) {
  const h = React.createElement;
  const { useEffect, useState, useRef } = React;
  const { useFeedback, Finding, PinEditor, FeedbackSummary } = createFeedbackControls(React);
  function useVisualReviewDocument(session, selection, read = readVisualReviewDocument) {
    const url = selection?.message?.document?.url ?? null;
    const expectedHash = selection?.message?.document?.declaredSha256 ?? null;
    const run = selection?.message?.id;
    const [loaded, setLoaded] = useState(null);
    useEffect(() => {
      if (!url) {
        setLoaded(null);
        return undefined;
      }
      const controller = new AbortController();
      setLoaded({ url, run, status: "loading" });
      const signal = typeof AbortSignal.any === "function" && typeof AbortSignal.timeout === "function" ? AbortSignal.any([controller.signal, AbortSignal.timeout(12e3)]) : controller.signal;
      read(session, url, signal, { expectedHash }).then(
        (value) => {
          if (!controller.signal.aborted) setLoaded({ url, run, status: "ready", value });
        },
        (error) => {
          if (!controller.signal.aborted) setLoaded({ url, run, status: "error", reason: error instanceof Error ? error.message : String(error) });
        }
      );
      return () => controller.abort();
    }, [session, url, run, expectedHash]);
    return loaded?.url === url && loaded?.run === run ? loaded : url ? { url, status: "loading" } : null;
  }
  function Frame({ label, shot, resolve }) {
    const [failed, setFailed] = useState(false);
    const [zoom, setZoom] = useState(false);
    const record = label === "Before" ? shot.before : shot.after;
    const resolved = label === "Before" ? shot.beforeMedia : shot.afterMedia;
    const src = resolved?.status === "available" ? resolve(resolved.url) : null;
    const alt = `${label}: ${shot.route} at ${shot.viewport}`;
    return h(
      "figure",
      { className: "el-visual-frame" },
      h("figcaption", null, label),
      src && !failed && h("button", { type: "button", "data-el-button": "link", "aria-label": (zoom ? "Fit " : "Actual size: ") + alt, "aria-pressed": zoom, onClick: () => setZoom(!zoom) }, zoom ? "Fit" : "Actual size"),
      src && !failed ? h(
        "div",
        { className: "el-frame-scroll", "data-zoom": zoom, tabIndex: zoom ? 0 : undefined, "aria-label": zoom ? "Scroll image at actual size" : undefined },
        h("img", { src, alt, width: record.width ?? undefined, height: record.height ?? undefined, loading: "lazy", onError: () => setFailed(true) })
      ) : h(
        "p",
        { role: "status", className: "el-visual-unavailable" },
        `${label} frame unavailable: ${resolved?.status === "unavailable" ? resolved.reason : "Buzz could not display it"}.`
      )
    );
  }
  function ShotActions({ shot, status, canDecide, decideHint, stale, onDecide, onAsk, buttonStyle, inputStyle, drafts }) {
    const key = frameKey(shot.frame);
    const remembered = drafts?.get(key);
    const [mode, setMode] = useState(remembered?.mode ?? null);
    const [draft, setDraft] = useState(remembered?.[remembered?.mode] ?? "");
    function updateDraft(text2) {
      setDraft(text2);
      drafts?.set(key, { ...drafts.get(key), mode, [mode]: text2 });
    }
    function discard() {
      setDraft("");
      setMode(null);
      if (drafts) {
        const current = { ...drafts.get(key), mode: null, [mode]: "" };
        if (current.ask || current.reject) drafts.set(key, current);
        else drafts.delete(key);
      }
    }
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState("");
    const field = useRef(null);
    const title = frameTitle(shot.frame);
    useEffect(() => {
      if (mode) field.current?.focus();
    }, [mode]);
    async function run(action) {
      if (busy) return;
      setBusy(true);
      setError("");
      try {
        if (await action()) discard();
      } catch (cause) {
        setError(cause instanceof Error ? cause.message : "The action could not be queued.");
      } finally {
        setBusy(false);
      }
    }
    const decisionsOpen = canDecide && !stale;
    const open = (next) => {
      setError("");
      const active = mode === next ? null : next;
      const current = drafts?.get(key);
      setDraft(current?.[active] ?? "");
      setMode(active);
      if (current) drafts.set(key, { ...current, mode: active });
    };
    return h(
      "div",
      { className: "el-visual-actions" },
      h(
        "div",
        { className: "el-visual-row" },
        h("button", {
          type: "button",
          "data-el-button": "outline",
          style: buttonStyle,
          disabled: busy || !decisionsOpen || status?.mine === "accept",
          onClick: () => run(() => onDecide(shot.frame, "accept", ""))
        }, status?.mine === "accept" ? "Accepted" : "Accept"),
        h("button", {
          type: "button",
          "data-el-button": "outline",
          style: buttonStyle,
          disabled: busy || !decisionsOpen,
          "aria-expanded": mode === "reject",
          onClick: () => open("reject")
        }, "Reject"),
        h("button", {
          type: "button",
          "data-el-button": "outline",
          style: buttonStyle,
          disabled: busy,
          "aria-expanded": mode === "ask",
          onClick: () => open("ask")
        }, "Ask")
      ),
      !decisionsOpen ? h("p", { className: "el-visual-meta" }, stale ? "Accept and reject need a capture of the current head." : decideHint) : null,
      mode ? h(
        "form",
        { className: "el-visual-form", onSubmit: (event) => {
          event.preventDefault();
          if (mode === "ask") {
            if (draft.trim()) void run(() => onAsk(shot.frame, draft));
          } else void run(() => onDecide(shot.frame, "reject", draft));
        } },
        h(
          "label",
          { className: "el-review-field" },
          mode === "ask" ? `Question about ${title}` : `Note for rejecting ${title} (optional)`,
          h("textarea", {
            ref: field,
            rows: 3,
            maxLength: 2e4,
            value: draft,
            disabled: busy,
            className: "el-review-comment-input",
            style: inputStyle,
            onInput: (event) => updateDraft(event.target.value),
            onChange: (event) => updateDraft(event.target.value)
          })
        ),
        error ? h("p", { role: "alert" }, error) : null,
        h(
          "div",
          { className: "el-visual-row" },
          mode === "ask" ? h("button", { type: "submit", className: "el-review-primary", "data-el-button": "primary", style: buttonStyle, disabled: busy || !draft.trim() }, busy ? "Queueing…" : "Send") : h("button", { type: "submit", className: "el-request", "data-el-button": "destructive", style: buttonStyle, disabled: busy }, busy ? "Queueing…" : "Reject frame"),
          h("button", { type: "button", className: "el-review-quiet", "data-el-button": "link", style: buttonStyle, disabled: busy, onClick: discard }, "Cancel")
        )
      ) : null
    );
  }
  function ShotCard({ shot, index, rollup, stale, props }) {
    const status = rollup.byFrame.get(frameKey(shot.frame));
    const [side, setSide] = useState("After");
    const titleId = `el-visual-shot-${index}`;
    const delta = `Delta: ${DELTA_TEXT[shot.deltaClass]}${shot.deltaRatio == null ? "" : ` (${(shot.deltaRatio * 100).toFixed(2)}%)`}`;
    const baseline = shot.baselineReplanned?.label ?? null;
    const decided = shot.baselineDecision ? [shot.baselineDecision.label, shot.baselineDecision.decision, shot.baselineDecision.reason].filter(Boolean) : [];
    const threads = props.threadsFor(shot.frame);
    const controls = props.controls;
    return h(
      "article",
      { className: "el-visual-shot", tabIndex: -1, "aria-labelledby": titleId, "data-frame": frameKey(shot.frame) },
      h("h3", { id: titleId, className: "el-visual-title" }, frameTitle(shot.frame)),
      h(
        "p",
        { className: "el-visual-meta" },
        `AI verdict: ${verdictText(shot.reviewVerdict)} · ${delta} · Frame ${STATE_TEXT[status?.state ?? "pending"]}`,
        status?.mine ? ` · You ${status.mine === "accept" ? "accepted" : "rejected"} it` : ""
      ),
      baseline ? h("p", { className: "el-visual-baseline" }, baseline) : null,
      decided.length ? h("p", { className: "el-visual-meta" }, `Baseline decision: ${decided.join(" · ")}`) : null,
      shot.before ? h(
        "div",
        { className: "el-visual-compare", role: "group", "aria-label": `Compare ${frameTitle(shot.frame)}`, "data-segments": "" },
        ["Before", "After"].map((label) => h("button", {
          key: label,
          type: "button",
          "data-el-button": "outline",
          "aria-pressed": side === label,
          onClick: () => setSide(label)
        }, label))
      ) : null,
      h(
        "div",
        { className: shot.before ? "el-visual-pair" : "el-visual-pair el-visual-single", "data-side": side },
        shot.before ? h(Frame, { label: "Before", shot, resolve: props.media }) : null,
        h(Frame, { label: "After", shot, resolve: props.media })
      ),
      shot.reasons.length ? h(
        "div",
        null,
        h("h4", { className: "el-visual-subtitle" }, "Reasons"),
        h("ul", { className: "el-visual-list" }, shot.reasons.map((reason, position) => h("li", { key: position }, reason)))
      ) : null,
      shot.findings.length ? h(
        "div",
        null,
        h("h4", { className: "el-visual-subtitle" }, "Findings"),
        h("ul", { className: "el-visual-list" }, shot.findings.map((finding, position) => h(Finding, {
          key: position,
          finding,
          shot,
          index: position,
          controls,
          canEdit: props.canEdit,
          media: props.media,
          answer: props.answers.get(findingKey(shot.frame, position))
        })))
      ) : null,
      h(PinEditor, { shot, media: props.media, controls, canEdit: props.canEdit }),
      h(ShotActions, {
        shot,
        status,
        stale,
        canDecide: props.canDecide,
        decideHint: props.decideHint,
        onDecide: props.onDecide,
        onAsk: props.onAsk,
        buttonStyle: props.buttonStyle,
        inputStyle: props.inputStyle,
        drafts: props.drafts
      }),
      threads.length ? h(
        "div",
        { className: "el-visual-threads", "aria-label": `Discussions on ${frameTitle(shot.frame)}`, role: "group" },
        threads.map((thread) => props.renderThread(thread))
      ) : null
    );
  }
  function Header({ state, rollup }) {
    const document = state.document;
    const short = state.commit.slice(0, 12);
    return h(
      "header",
      { className: "el-visual-header" },
      h("h2", { "data-el-section-title": "" }, "Visual review"),
      h("p", null, h("strong", null, `AI verdict: ${verdictText(document.verdict)}`)),
      document.summary ? h("p", { className: "el-visual-summary" }, document.summary) : null,
      document.rejection ? h(
        "p",
        { className: "el-visual-rejection" },
        h("strong", null, document.rejection.cause === "tooling" ? "Tooling rejection: " : "Rejection: "),
        document.rejection.line
      ) : null,
      document.blockedStages.length ? h(
        "div",
        null,
        h("h3", { className: "el-visual-subtitle" }, "Blocked stages"),
        h("ul", { className: "el-visual-list" }, document.blockedStages.map((stage, index) => h("li", { key: index }, stage)))
      ) : null,
      state.freshness === "stale" ? h("p", { role: "status", className: "el-review-notice" }, `Captured at ${short}, the change has moved on.`) : state.freshness === "carried" ? h("p", { role: "status", className: "el-visual-meta" }, `Captured at ${short}. The diff is unchanged at this head, so the capture still applies.`) : h("p", { className: "el-visual-meta" }, `Captured at ${short}.`),
      h(
        "p",
        { role: "status", className: "el-visual-counts" },
        `${plural(rollup.frames, "frame")} · ${rollup.accepted} accepted · ${rollup.rejected} rejected · ${rollup.pending} pending`
      ),
      rollup.mine.accepted || rollup.mine.rejected ? h("p", { className: "el-visual-meta" }, `Your decisions: ${rollup.mine.accepted} accepted, ${rollup.mine.rejected} rejected.`) : null,
      document.skippedShots ? h("p", { role: "alert" }, `${plural(document.skippedShots, "shot")} could not be read and ${document.skippedShots === 1 ? "is" : "are"} not shown.`) : null,
      h("p", { className: "el-visual-meta" }, "Accepting or rejecting a frame does not approve the change. Your review decision below is the verdict that counts.")
    );
  }
  function Mechanics({ rows }) {
    if (!rows.length) return null;
    return h(
      "section",
      { className: "el-visual-mechanics", "aria-labelledby": "el-visual-mechanics" },
      h("h3", { id: "el-visual-mechanics", "data-el-section-title": "" }, "Capture mechanics"),
      h("p", { className: "el-visual-meta" }, "Not blocking. These describe how frames were captured, not the change."),
      h(
        "div",
        { className: "el-visual-table" },
        h(
          "table",
          { "data-el-data-table": "" },
          h("thead", null, h("tr", null, h("th", { scope: "col" }, "Frame"), h("th", { scope: "col" }, "Code"), h("th", { scope: "col" }, "Count"))),
          h("tbody", null, rows.map((row, index) => h(
            "tr",
            { key: index },
            h("td", null, row.frame),
            h("td", null, h("code", null, row.code)),
            h("td", null, String(row.count))
          )))
        )
      )
    );
  }
  function SupportingEvidence({ state, media }) {
    const data = state.document.supporting;
    const [zoom, setZoom] = useState(null);
    if (!data) return null;
    const src = (file) => {
      const resolved = resolveFrame(state.message.attachments, file);
      return resolved.status === "available" ? media(resolved.url) : null;
    };
    return h(
      "section",
      { className: "el-visual-support", "aria-label": "Supporting evidence" },
      data.composites.length > 0 && h(
        "details",
        null,
        h("summary", null, "Composite images (" + data.composites.length + ")"),
        data.composites.map((item, index) => h(
          "figure",
          { key: index },
          h("figcaption", null, item.title),
          src(item.image) ? h(
            React.Fragment,
            null,
            h("button", { type: "button", "data-el-button": "outline", "aria-pressed": zoom === index, onClick: () => setZoom(zoom === index ? null : index) }, zoom === index ? "Fit image" : "Actual size"),
            h("div", { className: "el-frame-scroll", "data-zoom": zoom === index, tabIndex: zoom === index ? 0 : undefined }, h("img", { src: src(item.image), alt: item.title, loading: "lazy" }))
          ) : h("p", { role: "status" }, "Composite attachment unavailable.")
        ))
      ),
      data.motion.length > 0 && h(
        "details",
        null,
        h("summary", null, "Workflow recordings (" + data.motion.length + ")"),
        data.motion.map((item, index) => h(
          "figure",
          { key: index },
          h(
            "figcaption",
            null,
            item.title,
            item.durationMs ? " · " + Math.round(item.durationMs / 1e3) + "s" : ""
          ),
          src(item.video) ? h("video", {
            src: src(item.video),
            poster: item.poster ? src(item.poster) || undefined : undefined,
            controls: true,
            preload: "metadata",
            "aria-label": item.title
          }) : h("p", { role: "status" }, "Video attachment unavailable.")
        ))
      ),
      data.qa.actions.length > 0 && h(
        "details",
        null,
        h("summary", null, "Generated QA", data.qa.status && " · " + data.qa.status),
        h("ul", null, data.qa.actions.map((item, n) => h("li", { key: n }, [item.workflow, item.state || item.kind, item.routePath, item.viewport, item.status, item.error].filter(Boolean).join(" · "))))
      ),
      (data.improveRun.rounds.length > 0 || data.improveRun.diffScopeNotes.length > 0) && h(
        "details",
        null,
        h("summary", null, "Improvement history"),
        h("ol", null, data.improveRun.rounds.map((item, i) => h("li", { key: i }, [
          "Round " + (item.round ?? i + 1),
          item.agent,
          item.overallVerdict,
          ...[["shotCount", "shots"], ["actionableFindingCount", "actionable"], ["waivedFindingCount", "waived"], ["qaActionCount", "QA actions"]].filter(([key]) => item[key] != null).map(([key, label]) => item[key] + " " + label)
        ].filter(Boolean).join(" · ")))),
        data.improveRun.diffScopeNotes.map((note, index) => h("p", { key: index }, note))
      ),
      data.existingFeedback && h(
        "details",
        null,
        h("summary", null, "Previous capture feedback"),
        h(
          "p",
          null,
          [
            data.existingFeedback.verdict,
            data.existingFeedback.summary,
            data.existingFeedback.pinCount != null && data.existingFeedback.pinCount + " pins",
            data.existingFeedback.findingResponseCount != null && data.existingFeedback.findingResponseCount + " finding responses"
          ].filter(Boolean).join(" · ")
        ),
        data.existingFeedback.pins.map((p, i) => h("p", { key: "p" + i }, [
          p.shotId || p.route,
          p.kind,
          p.comment,
          p.region && Math.round(p.region.x * 100) + "% across, " + Math.round(p.region.y * 100) + "% down"
        ].filter(Boolean).join(" · "))),
        data.existingFeedback.findingResponses.map((f, i) => h("p", { key: "f" + i }, [
          f.shotId,
          f.findingIndex != null && "Finding " + (f.findingIndex + 1),
          f.question,
          Object.hasOwn(DISPOSITIONS, f.disposition) ? DISPOSITIONS[f.disposition] : "",
          f.note
        ].filter(Boolean).join(" · ")))
      )
    );
  }
  function ReviewRun({ props }) {
    const { state, rollup } = props;
    const submissions = props.submissions ?? [];
    const [selectedSigner, setSelectedSigner] = useState("");
    const saved = submissions.find((row) => row.signer === props.viewer);
    const own = useFeedback(saved, props.onFeedback, props.drafts, state.message.id);
    const other = submissions.find((row) => row.signer === selectedSigner) ?? (!props.canDecide && !saved ? submissions[0] : null);
    const controls = other && other.signer !== props.viewer ? { ...own, value: other.feedback } : own;
    const [onlyUnanswered, setOnlyUnanswered] = useState(false);
    const surface = useRef(null);
    const currentFinding = useRef(null);
    const answers = new Map(controls.value.findingResponses.map((entry) => [findingKey(entry.frame, entry.findingIndex), entry]));
    const isUnanswered = (shot, index) => !answers.has(findingKey(shot.frame, index));
    const unanswered = state.shots.reduce((total, shot) => total + shot.findings.filter((_, i) => isUnanswered(shot, i)).length, 0);
    const visible = onlyUnanswered ? state.shots.filter((shot) => shot.findings.some((_, i) => isUnanswered(shot, i))) : state.shots;
    const canEdit = Boolean(controls === own && props.onFeedback && props.canDecide && state.freshness === "current" && !state.document.skippedShots);
    function nextFinding() {
      const nodes = [...surface.current.querySelectorAll("[data-unanswered=true]")];
      const index = nodes.indexOf(currentFinding.current);
      const node = nodes[(index + 1) % nodes.length];
      if (node) {
        currentFinding.current = node;
        node.focus();
        node.scrollIntoView?.({ block: "center" });
      }
    }
    return h(
      "div",
      { ref: surface },
      h(Header, { state, rollup }),
      submissions.some((row) => row.signer !== props.viewer) && h("label", null, "Show feedback from ", h(
        "select",
        {
          value: controls === own ? "" : other.signer,
          onChange: (e) => {
            setOnlyUnanswered(false);
            setSelectedSigner(e.target.value);
          }
        },
        props.canDecide && h("option", { value: "" }, "You"),
        submissions.filter((row) => row.signer !== props.viewer).map((row) => h("option", { key: row.signer, value: row.signer }, row.signer.slice(0, 12) + " · " + row.action))
      )),
      state.shots.some((shot) => shot.findings.length > 0) && h(
        "div",
        { className: "el-visual-row", role: "group", "aria-label": "Finding navigation" },
        h("label", null, h("input", { type: "checkbox", checked: onlyUnanswered, onChange: (e) => setOnlyUnanswered(e.target.checked) }), " Shots needing a response"),
        h("span", { role: "status" }, unanswered + " unanswered"),
        h("button", { type: "button", "data-el-button": "outline", onClick: nextFinding, disabled: !unanswered }, "Next unanswered finding")
      ),
      visible.map((shot, index) => h(ShotCard, {
        key: frameKey(shot.frame) + index,
        shot,
        index,
        rollup,
        stale: state.freshness === "stale",
        props: { ...props, controls, canEdit, answers }
      })),
      !visible.length && h("p", { role: "status" }, onlyUnanswered ? "All findings have a response." : "This visual review has no frames."),
      h(Mechanics, { rows: state.document.mechanics }),
      h(SupportingEvidence, { state, media: props.media }),
      h(FeedbackSummary, { controls, canEdit, unanswered, submissions })
    );
  }
  function VisualReviewTab(props) {
    const { state, rollup } = props;
    let body;
    if (state.status === "none") body = h("p", { role: "status", className: "el-review-notice" }, "No visual review was published for this change.");
    else if (state.status === "loading") body = h("p", { role: "status", className: "el-review-status" }, "Loading the visual review…");
    else if (state.status === "unreadable") {
      body = h(
        "div",
        { className: "el-review-notice" },
        h("p", { role: "alert" }, `This visual review is unreadable: ${state.reason}.`),
        h("p", { className: "el-visual-meta" }, `Published at ${state.commit.slice(0, 12)} by ${state.message.signer.slice(0, 8)}.`)
      );
    } else {
      body = h(ReviewRun, { key: state.message.id, props });
    }
    return h("section", { className: "el-visual", tabIndex: -1, "aria-label": "Visual review" }, body);
  }
  return { useVisualReviewDocument, VisualReviewTab };
}

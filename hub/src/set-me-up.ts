// Set me up: one step at a time (install, update, remove), each through Buzz's own review; stops on cancel. Its
// button is the page's one primary action and its progress or result shows as a page notice.
import type { HubApp } from "./runtime";
import type { SetupStep } from "./types";
import { settledText } from "./approve";
import { INSTALL_HINT } from "./catalog";
import { actionIcon, button } from "./controls";
import { errText } from "./diagnostics";
import { createSignal, stopAll } from "./runtime";
import { updateStepOutcome } from "./silent-updates";
import { progressText, readStatus, setupQueue, stepLabel } from "./status";

/** Set me up's run: its status, steps, the current step and its message. */
interface SetupRun {
  status: "idle" | "running" | "remove" | "done" | "stopped" | "failed";
  steps: SetupStep[];
  index: number;
  message: string;
}

/** How one Set me up step ended (runStep, updateStepOutcome). */
type StepOutcome = "done" | "cancelled" | Readonly<{ cancelled?: string; waiting?: string; stopped?: string; failed?: string }>;

/** A person's choice while a remove step waits, or the plugin being gone. */
type RemovalEnd = "removed" | "next" | "stop";

/** The run before Set me up starts and after a result is dismissed or goes stale. */
const idleRun = (): SetupRun => ({ status: "idle", steps: [], index: 0, message: "" });

export function createSetMeUp({ hub, store, silent, updates, buzz }: HubApp) {
  const { React, h, rows, getInstaller } = hub;
  const { refresh, getState, useStore } = store;
  // run: { status: "idle" | "running" | "remove" | "done" | "stopped" | "failed", steps, index, message }
  let run: SetupRun = idleRun();
  const runChanged = createSignal();
  const setRun = (patch: Partial<SetupRun>) => { run = { ...run, ...patch }; runChanged.notify(); };
  let stopRequested = false;
  let removeChoice: ((value: RemovalEnd) => void) | undefined; // resolves the wait on a remove step: "next" | "stop"
  // An update that installs by itself (updateOffer waits: a new preview's updater not published yet, a
  // version not in the team policy yet, a failure EL Hub retries) is no step: there is nothing to review.
  const updatesByItself = (id: string) => silent.offerFor([id], { candidate: !!getState().details[id]?.latest }).waits;
  const allSteps = () => {
    const state = getState();
    return setupQueue({ rows, statuses: state.statuses, details: state.details, retired: state.retired });
  };
  // A plugin Buzz's review left as it was is not asked again here; its row still offers Update.
  const currentSteps = () => allSteps().filter((step) => step.kind !== "update" || (!updatesByItself(step.id) && !silent.settledNow([step.id]).length));

  /** Waits until a retired plugin is gone, or the person chooses Continue or Stop. */
  function waitForRemoval(id: string) {
    return new Promise<RemovalEnd>((resolve) => {
      const stops: (() => void)[] = [];
      const done = (value: RemovalEnd) => { stopAll(stops.splice(0)); removeChoice = undefined; resolve(value); };
      removeChoice = done;
      const check = () => { if (readStatus(getInstaller(), id) === "absent") done("removed"); };
      try { const off = getInstaller()?.subscribeInstallationStatus?.(id, check); if (typeof off === "function") stops.push(off); } catch {}
      check();
    });
  }

  async function runStep(step: SetupStep): Promise<StepOutcome> {
    const installer = getInstaller();
    if (step.kind === "install") {
      if (readStatus(installer, step.id) === "installed") return "done";
      let outcome: unknown = "unavailable";
      try { if (typeof installer?.requestInstall === "function") outcome = await installer.requestInstall(step.source); } catch {}
      if (outcome === "installed" || outcome === "updated") return "done";
      if (outcome === "cancelled") return "cancelled";
      return { failed: INSTALL_HINT + step.source.path + "." };
    }
    if (step.kind === "update") {
      if (getState().details[step.id]?.update !== "available") return "done";
      const r = await updates.requestUpdates([step.id], step.id);
      const outcome = updateStepOutcome(r);
      // The row's cancel note (which address the next press uses) belongs in Set me up's message too.
      return outcome === "cancelled" && r?.note ? { cancelled: r.note } : outcome;
    }
    if (readStatus(installer, step.id) !== "installed") return "done";
    const line = await buzz.openUninstall(step.id, step.name);
    setRun({ status: "remove", message: `${line} EL Hub continues when it is gone.` });
    const choice = await waitForRemoval(step.id);
    setRun({ status: "running", message: "" });
    return choice === "stop" ? "cancelled" : "done";
  }

  async function setMeUp() {
    if (run.status === "running" || run.status === "remove") return;
    refresh();
    const steps = currentSteps();
    stopRequested = false;
    if (!steps.length) {
      // The rest are updates that install by themselves, or ones Buzz's review left as they were (settled).
      const left = allSteps();
      const settled = left.filter((step) => silent.settledNow([step.id]).length).map((step) => step.name);
      const byItself = left.length - settled.length;
      return setRun({ status: "done", steps, index: 0, message: !left.length ? "Nothing to do: every team plugin is installed and up to date."
        : !settled.length ? "Nothing to review now: the remaining updates install by themselves."
        : `Nothing to review now${byItself ? `: ${byItself === 1 ? "one update installs by itself" : `${byItself} updates install by themselves`}` : ""}. ${settledText(settled)}` });
    }
    setRun({ status: "running", steps, index: 0, message: "" });
    const waiting: string[] = [];
    for (let i = 0; i < steps.length; i++) {
      if (stopRequested) return setRun({ status: "stopped", index: i, message: `Stopped before step ${progressText(i, steps.length)}.` });
      setRun({ status: "running", index: i, message: "" });
      let result: StepOutcome;
      try { result = await runStep(steps[i]); } catch (e) { result = { failed: errText(e) }; }
      const r = typeof result === "string" ? undefined : result;
      refresh();
      if (result === "cancelled" || r?.cancelled || stopRequested) return setRun({ status: "stopped", index: i, message: `Stopped at ${progressText(i, steps.length)}: ${stepLabel(steps[i])} was not finished.${r?.cancelled ? ` ${r.cancelled}` : ""} Choose Set me up to continue.` });
      if (r?.waiting) { waiting.push(`${steps[i].name}: ${r.waiting}`); continue; }
      if (r?.stopped) return setRun({ status: "stopped", index: i, message: `${stepLabel(steps[i])}: ${r.stopped} Then choose Set me up to continue.` });
      if (r?.failed) return setRun({ status: "failed", index: i, message: `${stepLabel(steps[i])}: ${r.failed}` });
    }
    const finished = steps.length - waiting.length;
    setRun({ status: "done", index: steps.length, message: waiting.length
      ? `Done: ${finished} of ${steps.length} steps finished; the rest update by themselves. ${waiting.join(" ")}`
      : `Done: ${steps.length} step${steps.length === 1 ? "" : "s"} finished.` });
  }

  function stopSetup() {
    stopRequested = true;
    updates.cancelReview();
    if (removeChoice) removeChoice("stop");
  }

  // A result (stopped, failed, done) describes the statuses it saw; any later change makes it stale.
  store.onStatusesChanged = () => {
    if (run.status !== "idle" && run.status !== "running" && run.status !== "remove") setRun(idleRun());
  };
  const getRun = () => run;
  const useRun = () => React.useSyncExternalStore(runChanged.subscribe, getRun, getRun);

  /** The one primary action, in the toolbar's action group. Same place and size while it runs. */
  function SetMeUpButton() {
    useStore();
    silent.useLast();
    const r = useRun();
    const pending = currentSteps();
    const busy = r.status === "running" || r.status === "remove";
    if (!busy && !pending.length) return null;
    const count = busy ? r.steps.length : pending.length;
    return h("button", { ...button(true), "data-el-action": "set-me-up", disabled: busy, "aria-busy": busy || undefined,
      title: `Installs, updates and removals one at a time. Each opens Buzz's review${pending.length ? `: ${pending.map(stepLabel).join(", ")}` : ""}.`,
      onClick: () => { void setMeUp(); } }, actionIcon(hub, "M1 4l2 2 3-4M8 4h6M1 11l2 2 3-4M8 11h6"), `Set me up (${count} step${count === 1 ? "" : "s"})`);
  }

  /** Set me up progress or its result, as a page notice. A stale result clears itself; Dismiss hides it. */
  function SetMeUpNotice() {
    useStore();
    const r = useRun();
    const pending = currentSteps();
    const busy = r.status === "running" || r.status === "remove";
    const step = r.steps[r.index];
    if (!busy && (r.status === "idle" || !r.message || (!pending.length && r.status !== "done"))) return null;
    const text = busy
      ? `Step ${progressText(r.index, r.steps.length)}: ${step ? stepLabel(step) : ""}. ${r.status === "remove" ? r.message : "Review it in Buzz."}`.trim()
      : r.message;
    return h("div", { "data-el-notice": r.status === "failed" ? "alert" : "", "data-el-section": "set-me-up", role: "group", "aria-label": "Set me up" },
      h("p", { role: r.status === "failed" ? "alert" : "status", "aria-live": "polite" }, text),
      h("div", { "data-el-notice-actions": "" },
        r.status === "remove" && h("button", { ...button(), "data-el-action": "removed-continue", onClick: () => removeChoice?.("next") }, "Continue"),
        busy
          ? h("button", { ...button(), "data-el-action": "stop-setup", onClick: stopSetup }, "Stop")
          : h("button", { ...button(), "data-el-action": "dismiss-setup", "aria-label": "Dismiss the Set me up result", onClick: () => setRun(idleRun()) }, "Dismiss")));
  }

  return { currentSteps, SetMeUpButton, SetMeUpNotice };
}

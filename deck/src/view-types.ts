// What the Operator page hands its views: the operation in progress, where its feedback goes, how fresh the view is.
import type { ReactNode } from "react";

/** An operation the page runs for a view (a sidecar action, an el-deck command, a claim, a sign-in): what it is, its
 * progress lines, and how it ended. */
export type Operation = {
  kind: string;
  id: string;
  label: string;
  topic: string;
  busy: boolean;
  lines: string[];
  message: string;
  error: boolean;
  command: string;
};
/** The operation panel, placed in a view beside the controls of the actions it ran (patterns may end in *). */
export type Feedback = (...actions: string[]) => ReactNode;
/** How fresh a view's data is: current, stale, refreshing, unavailable, choose (a project first)... */
export type ViewState = string;
/** Runs an el-deck command for a view: its operation id and label, the arguments, stdin and the declared process. */
export type RunCli = (id: string, label: string, args: string[], input?: string, processId?: string) => Promise<string | null>;

// The controls every EL Hub view draws the same way: Buzz's button props, the toolbar's action icons, muted text.
import type { HubRuntime } from "./runtime";

/** Props of a Buzz button (control shape): outline, or prominent for the one primary action. */
export const button = (primary = false) => ({
  type: "button", className: "buzz-button", "data-button-shape": "control",
  "data-variant": primary ? "prominent" : "outline",
  "data-el-button": primary ? "primary" : "outline",
});

/** Text set back from its surroundings. */
export const muted = { opacity: 0.65 };

/** A 16px stroked icon for a toolbar button, drawn from one SVG path. */
export const actionIcon = ({ h }: HubRuntime, path: string) => h("svg", {
  "aria-hidden": "true", focusable: "false", width: 16, height: 16, viewBox: "0 0 16 16",
  fill: "none", stroke: "currentColor", strokeWidth: 1.5, strokeLinecap: "round", strokeLinejoin: "round",
}, h("path", { d: path }));

/** A short line under a form: a status or an alert. */
export interface Notice {
  kind: "status" | "alert";
  text: string;
}

// What the Operator's modules share, created once by apply: the plugin context and its host, the el-deck controller,
// the host's React with `h`, and the Operator's charts.
import type { ReactElement, ReactNode } from "react";
import type { DeckController } from "./controller";
import type { CreateElement, Drawn, FieldProps } from "./elements";
import type { HostContext } from "./host";
import type { OperatorCharts } from "./operator-charts.js";

/** The runtime of one activation: each module's components close over it instead of over apply. */
export type DeckRuntime = Readonly<{
  ctx: HostContext;
  /** ctx.host: the commands and processes the manifest declares. */
  host: HostContext["host"];
  controller: DeckController;
  /** ctx.react: the host's React. */
  React: HostContext["react"];
  h: CreateElement;
  charts: OperatorCharts;
}>;

/** React.createElement that wraps a labelled form field (an input, textarea or select with an aria-label, other than a
 * checkbox) in its label, with " (required)" after the label of a required one. */
export function labelledCreateElement(React: HostContext["react"]): CreateElement {
  const h: CreateElement = (type: string | Drawn<FieldProps>, props?: FieldProps | null, ...children: ReactNode[]): ReactElement => {
    const element = React.createElement(type, props, ...children);
    if (typeof type === "string" && ["input", "textarea", "select"].includes(type) && props?.["aria-label"] && props.type !== "checkbox") {
      return React.createElement("label", { className: "el-deck-field", key: props.key }, React.createElement("span", null, props["aria-label"], props.required ? " (required)" : ""), element);
    }
    return element;
  };
  return h;
}

/** useSyncExternalStore's subscription and snapshot for a host service this Buzz does not have. */
export const noSubscribe = () => () => {};
export const noSnapshot = () => null;

// What the Operator's modules share, created once by apply: the plugin context and its host, the el-deck controller,
// the host's React with `h`, and the Operator's charts.
import type { ComponentType, ReactElement, ReactNode } from "react";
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
  /** Draws another plugin's component so that a throw in it leaves that one section out (embeddedBoundary). */
  Embedded: ComponentType<EmbeddedProps>;
}>;
/** What Embedded draws, and what it calls when that throws (the section then draws nothing). */
export type EmbeddedProps = Readonly<{ children?: ReactNode; onError?: () => void }>;

/** An error boundary for another plugin's component drawn inside Deck: when it throws, the boundary draws nothing in
 * its place and calls onError, and the rest of Deck's page stays. */
export function embeddedBoundary(React: HostContext["react"]): ComponentType<EmbeddedProps> {
  return class EmbeddedBoundary extends React.Component<EmbeddedProps, { failed: boolean }> {
    state = { failed: false };
    static getDerivedStateFromError(): { failed: boolean } { return { failed: true }; }
    componentDidCatch(): void { this.props.onError?.(); }
    render(): ReactNode { return this.state.failed ? null : this.props.children; }
  };
}

/** The component another plugin registered as a panel for `target`, when it is one (a function or React's memo,
 * forwardRef or lazy object), else null: a missing panel and a value that cannot be drawn are both left out. */
export function embeddedPanel<Props>(ctx: HostContext, target: string): ComponentType<Props> | null {
  const component: unknown = ctx.panels?.resolve?.(target)?.component;
  const drawable = typeof component === "function" || (typeof component === "object" && component !== null && "$$typeof" in component);
  // Another plugin's panel, drawn with the props it and Deck agree on (not Buzz's PanelProps): typed by that agreement.
  return drawable ? component as ComponentType<Props> : null;
}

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

// What Standups' tests share: present(), the fake host's type, and the types of what apply registers as the tests
// read them.
import assert from "node:assert/strict";
import type { ComponentType, ReactElement } from "react";
import type { Plugin } from "./plugin.ts";

/** The host apply takes: Buzz's Context with the parts Standups reads typed (src/types.ts, HostContext). */
type Host = Parameters<Plugin["apply"]>[0];

/** value, failing the test when it is missing (where the test expects it present). */
export function present<T>(value: T | null | undefined): T {
  assert.ok(value !== null && value !== undefined, "expected a value");
  return value;
}

// The fakes hand apply only the services the plugin reads; Buzz's Context type is the whole host.
export const host = (services: object): Host => services as Host;

/** The props the tests hand a registered component (a card's message, a composer's session, a panel's target). */
export type Props = Readonly<Record<string, unknown>>;
/** What apply registers as the tests read it: its id and component, and a card's matches or a panel's extras. */
export type Registered = Readonly<{
  id: string;
  title?: string;
  placement?: string;
  layout?: string;
  component: (props: Props) => ReactElement | null;
  /** A card's test of a message, or a panel's of a target. */
  matches?: (value: object | string) => boolean;
  keepOpen?: boolean;
  addressable?: boolean;
  channelPlacement?: string;
  channelLauncher?: ComponentType<Props>;
}>;


/** value as an HTML element (what the plugin draws: dataset, focus(), click()), failing the test when it is missing or is not one. */
export function html(value: Element | null | undefined): HTMLElement {
  const element = present(value);
  const view = present(element.ownerDocument.defaultView);
  assert.ok(element instanceof view.HTMLElement, "expected an HTML element");
  return element;
}

/** value as a link (an <a>), failing the test when it is missing or is not one. */
export function anchor(value: Element | null | undefined): HTMLAnchorElement {
  const element = present(value);
  const view = present(element.ownerDocument.defaultView);
  assert.ok(element instanceof view.HTMLAnchorElement, "expected a link");
  return element;
}

/** Calls value, which the test expects to be a function (a window slot's), failing the test when it is not one. */
export function invoke(value: unknown, ...args: unknown[]): unknown {
  assert.ok(typeof value === "function", "expected a function");
  return value(...args);
}

/** value as a button, failing the test when it is missing or is not one. */
export function button(value: Element | null | undefined): HTMLButtonElement {
  const element = present(value);
  const view = present(element.ownerDocument.defaultView);
  assert.ok(element instanceof view.HTMLButtonElement, "expected a button");
  return element;
}

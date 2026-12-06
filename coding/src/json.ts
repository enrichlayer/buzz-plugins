// Reading values whose shape the plugin does not know yet: parsed JSON, relay events and thrown values.

/** A plain object read from JSON or a host value: its fields still unknown. */
export type JsonObject = Record<string, unknown>;

/** Whether a value is an object (arrays included), so its fields can be read. */
export function isObject(value: unknown): value is JsonObject {
  return typeof value === "object" && value !== null;
}

/** Whether `value` is one of `values`, as `values.includes(value)` decides. */
export function isOneOf<T>(values: readonly T[], value: unknown): value is T {
  const list: readonly unknown[] = values;
  return list.includes(value);
}

/** `error?.message`: the field of any thrown value (an Error, a string, an object), else undefined. */
export function messageOf(error: unknown): unknown {
  return (typeof error === "object" && error !== null) || typeof error === "function"
    ? "message" in error ? error.message : undefined : undefined;
}

/** `error?.name`, as messageOf reads the message. */
export function nameOf(error: unknown): unknown {
  return (typeof error === "object" && error !== null) || typeof error === "function"
    ? "name" in error ? error.name : undefined : undefined;
}

/** `error.delivery`, the delivery an outbox failure carries (waitForOutboxDelivery), as messageOf reads the message. */
export function deliveryOf(error: unknown): unknown {
  return (typeof error === "object" && error !== null) || typeof error === "function"
    ? "delivery" in error ? error.delivery : undefined : undefined;
}

/** The strings of a JSON array the plugin wrote itself (JSON.stringify of a list of strings). */
export function parseStringList(text: string): string[] {
  const value = JSON.parse(text);
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === "string") : [];
}

/** The lists of strings in a JSON array of lists the plugin wrote itself (JSON.stringify of string tuples). */
export function parseStringLists(text: string): string[][] {
  const value = JSON.parse(text);
  return Array.isArray(value)
    ? value.filter((item): item is string[] => Array.isArray(item) && item.every((entry) => typeof entry === "string")) : [];
}

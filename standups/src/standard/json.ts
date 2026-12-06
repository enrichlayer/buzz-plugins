// Copied from shared/standard/json.ts by `npm run sync`: edit it there, then run `npm run sync`.
// Narrowing for values that arrive untyped: parsed JSON, saved settings, relay events, host values and thrown values.
// Each helper is the common form of what the plugins wrote for themselves; where two plugins' helpers behaved
// differently, both are here under different names (see shared/standard/README.md, Differences kept).

/** An object whose fields are still unknown, read and checked one by one. */
export type JsonObject = Readonly<Record<string, unknown>>;

/**
 * Whether a value is an object whose fields can be read: arrays included, as `typeof` says, null excluded.
 * (`Boolean(value) && typeof value === "object"` decides the same for every value.)
 */
export function isObject(value: unknown): value is JsonObject {
  return typeof value === "object" && value !== null;
}

/** Whether a value is an object and not an array: the shape of a JSON object, a profile, an entry or an event's body. */
export function isPlainObject(value: unknown): value is JsonObject {
  return isObject(value) && !Array.isArray(value);
}

/** Whether `value?.[key]` can read a field of a value: an object (arrays included) or a function. */
export function hasFields(value: unknown): value is JsonObject {
  return isObject(value) || typeof value === "function";
}

/** Number.isInteger, as a type guard. */
export function isInteger(value: unknown): value is number {
  return Number.isInteger(value);
}

/**
 * Number.isFinite, as a type guard: true only for a finite number. Its false branch also excludes NaN and the
 * infinities, which are numbers: use it where the false branch does not read the value as a number.
 */
export function isFiniteNumber(value: unknown): value is number {
  return Number.isFinite(value);
}

/** A list's items, or none for anything that is not an array (a typed list keeps its item type). */
export function list<T>(value: readonly T[] | null | undefined): readonly T[];
export function list(value: unknown): readonly unknown[];
export function list(value: unknown): readonly unknown[] {
  return Array.isArray(value) ? value : [];
}

/** Whether value is one of the items, as `items.includes(value)` decides (SameValueZero: NaN is one of [NaN]). */
export function isOneOf<T>(items: readonly T[], value: unknown): value is T {
  const known: readonly unknown[] = items;
  return known.includes(value);
}

/** Whether value is one of the items by `===`, as `items.some((item) => item === value)` decides: NaN is never one. */
export function isOneOfStrictly<T>(items: readonly T[], value: unknown): value is T {
  return items.some((item) => item === value);
}

/** `value?.[key]` for any value: an object's (or an array's) field, else undefined. */
export function fieldOf(value: unknown, key: string): unknown {
  return isObject(value) ? value[key] : undefined;
}

/**
 * A JSON object's field: `value[key]` when value is an object that is not an array, else undefined (unlike fieldOf,
 * an array's `length` or index reads as undefined).
 */
export function plainFieldOf(value: unknown, key: string): unknown {
  return isPlainObject(value) ? value[key] : undefined;
}

/**
 * JSON.parse of a value read as text, its answer typed unknown until checked: JSON.parse converts its argument to a
 * string, and so does this (null parses as null). Throws as JSON.parse does.
 */
export function parseJson(text: unknown): unknown {
  return JSON.parse(String(text));
}

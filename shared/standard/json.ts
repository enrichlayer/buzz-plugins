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

/** A list's items, or none for anything that is not an array. */
export function list(value: unknown): readonly unknown[] {
  return Array.isArray(value) ? value : [];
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

/** JSON.parse, its answer typed as unknown until checked. Throws as JSON.parse does. */
export function parseJson(text: string): unknown {
  return JSON.parse(text);
}

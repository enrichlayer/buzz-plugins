// Narrowing for data that arrives untyped: JSON from X and local storage, and the host's page previews.

/** A JSON object (or array) whose fields are read and checked one by one. */
export type JsonObject = { readonly [key: string]: unknown };

/** Whether `value` is an object whose fields can be read (arrays included, as `typeof` says). */
export function isObject(value: unknown): value is JsonObject {
  return typeof value === "object" && value !== null;
}

/** Number.isInteger, as a type guard. */
export function isInteger(value: unknown): value is number {
  return Number.isInteger(value);
}

/** Number.isFinite, as a type guard. */
export function isFiniteNumber(value: unknown): value is number {
  return Number.isFinite(value);
}

/**
 * A parsed JSON answer read field by field the way `answer.field` reads it: an object as it is, any other value as
 * an object with none of the fields asked for (a string or number has none of them), and null, like reading a
 * field of null, a TypeError.
 */
export function jsonObject(value: unknown): JsonObject {
  if (value === null || value === undefined) throw new TypeError("Cannot read fields of " + value);
  return isObject(value) ? value : {};
}

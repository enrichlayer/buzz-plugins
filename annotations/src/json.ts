// Narrowing for the annotation marker's JSON, which anyone in the channel may have written.

/** A JSON object (or array) whose fields are read and checked one by one. */
export type JsonObject = { readonly [key: string]: unknown };

/** Whether `value` is an object whose fields can be read (arrays included, as `typeof` says). */
export function isObject(value: unknown): value is JsonObject {
  return value !== null && typeof value === "object";
}

/** Number.isInteger, as a type guard. */
export function isInteger(value: unknown): value is number {
  return Number.isInteger(value);
}

/** Whether `value` is an integer or no value at all, so that `value ?? <an integer>` is an integer. */
export function isOptionalInteger(value: unknown): value is number | null | undefined {
  return value === null || value === undefined || Number.isInteger(value);
}

/** Whether `value ?? ""` is a string: a string, or no value at all. */
export function isOptionalString(value: unknown): value is string | null | undefined {
  return typeof (value ?? "") === "string";
}

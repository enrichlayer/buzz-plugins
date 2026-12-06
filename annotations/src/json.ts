// Narrowing for the annotation marker's JSON, which anyone in the channel may have written: the checks only this
// plugin makes. The common ones (isObject, isInteger) are the standard's (./standard/json).

/** Whether `value` is an integer or no value at all, so that `value ?? <an integer>` is an integer. */
export function isOptionalInteger(value: unknown): value is number | null | undefined {
  return value === null || value === undefined || Number.isInteger(value);
}

/** Whether `value ?? ""` is a string: a string, or no value at all. */
export function isOptionalString(value: unknown): value is string | null | undefined {
  return typeof (value ?? "") === "string";
}

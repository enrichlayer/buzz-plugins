// Copied from shared/standard/errors.ts by `npm run sync`: edit it there, then run `npm run sync`.
// Reading what was thrown: an Error, a string, an object or anything else. Three forms, because the plugins read
// thrown values in three different ways and each keeps its own (shared/standard/README.md, Differences kept).
import { isObject } from "./json";

/** `error?.[key]` for any thrown value: the field of an object or a function (an Error is an object), else undefined. */
export function thrownField(error: unknown, key: string): unknown {
  if (!(isObject(error) || typeof error === "function") || !(key in error)) return undefined;
  const value: unknown = Reflect.get(error, key);
  return value;
}

/** `error?.message` for any thrown value, of whatever type it has: thrownField(error, "message"). */
export function messageOf(error: unknown): unknown {
  return thrownField(error, "message");
}

/** The message of a thrown object (an Error) when it is a string, else "". A function's message is not read. */
export function messageText(error: unknown): string {
  const message = isObject(error) ? error["message"] : undefined;
  return typeof message === "string" ? message : "";
}

/** An error's message as a page shows it: an Error's message, and any other thrown value as String(value). */
export function errorText(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

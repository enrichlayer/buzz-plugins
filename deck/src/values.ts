import type { JsonObject } from "./types";
// Readers for values from el-deck's observations and processes: a finite number, a bounded string, a list, a
// diagnostic's first sentence.

export const number = (value: unknown): number | null => typeof value === "number" && Number.isFinite(value) ? value : null;
/** Whether a value is a finite number: number(value) !== null, as a check TypeScript can follow. */
export const isFiniteNumber = (value: unknown): value is number => number(value) !== null;
/** A number as the page writes it (grouped digits in the viewer's locale), or "—" when it is not a finite number. */
export const formatNumber = (value: unknown): string => !isFiniteNumber(value) ? "—" : new Intl.NumberFormat().format(value);
/** The value's first `maximum` characters when it is a string, else null. */
export function text(value: string, maximum?: number): string;
export function text(value: unknown, maximum?: number): string | null;
export function text(value: unknown, maximum = 4096): string | null { return typeof value === "string" ? value.slice(0, maximum) : null; }
export function diagnosticSummary(value: string): string {
  const first = value.trim().split(/\n|;\s|\s[—–]\s|:\s+\/|(?<=[.!?])\s/)[0].trim() || value.trim();
  if (first.length <= 120) return first;
  return (first.slice(0, 117).replace(/\s+\S*$/, "") || first.slice(0, 117)) + "…";
}
/** A caught error's message, or the thrown value as text. */
export const errorMessage = (error: unknown): string => error instanceof Error ? error.message : String(error);
/** Whether a value is an object (arrays included), so its fields can be read. */
export function isObject(value: unknown): value is JsonObject {
  return typeof value === "object" && value !== null;
}
/** A field of a value that may be an object (a caught error): its value, or undefined, as `value?.[key]` reads it. */
export const fieldOf = (value: unknown, key: string): unknown => (isObject(value) ? value[key] : undefined);
/** The value when it is a list, else an empty one: what a list field of an observation holds, or nothing. */
export function list<T>(value: T[] | null | undefined): T[];
export function list<T>(value: readonly T[] | null | undefined): readonly T[];
export function list(value: unknown): unknown[];
export function list(value: unknown): unknown[] { return Array.isArray(value) ? value : []; }
/** Whether a value is one of the given strings: includes, asked about a value not yet known to be a string. */
export function isOneOf(values: readonly string[], value: unknown): value is string {
  return typeof value === "string" && values.includes(value);
}
/** Whether a value is truthy, as filter(Boolean) keeps it, as a check TypeScript can follow (no null or undefined). */
export const truthy = <T>(value: T | null | undefined | false | 0 | ""): value is T => Boolean(value);
/** Whether a value is a relay event id (a message or thread root): 64 hex digits, any case. */
export const isEventId = (value: string | null | undefined): value is string => /^[a-f0-9]{64}$/i.test(value ?? "");

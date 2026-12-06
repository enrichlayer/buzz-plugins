// Readers for values from el-deck's observations and processes that only the Operator has (the standard's json.ts has
// the shared ones): a finite number or null, a bounded string, a diagnostic's first sentence, a number as the page
// writes it, truthy items and relay event ids.
import { isFiniteNumber } from "./standard/json";

/** The value when it is a finite number, else null. */
export const number = (value: unknown): number | null => typeof value === "number" && Number.isFinite(value) ? value : null;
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
/** Whether a value is truthy, as filter(Boolean) keeps it, as a check TypeScript can follow (no null or undefined). */
export const truthy = <T>(value: T | null | undefined | false | 0 | ""): value is T => Boolean(value);
/** Whether a value is a relay event id (a message or thread root): 64 hex digits, any case. */
export const isEventId = (value: string | null | undefined): value is string => /^[a-f0-9]{64}$/i.test(value ?? "");

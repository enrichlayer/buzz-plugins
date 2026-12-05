// ---------------------------------------------------------------------------------------------------------------
// JSON as it enters: from Enrich Layer's API, localStorage and relay events, read as `unknown` and narrowed here.

import type { CompanyResponse, PersonResponse } from "./api-types";
import type { JsonRecord, LooseObject } from "./types";

/** Whether a value is an object whose fields can be read (an array counts, as `typeof` says). */
export const isRecord = (value: unknown): value is JsonRecord => Boolean(value) && typeof value === "object";
/** Whether a value is an object and not an array: the shape of a profile, an entry or an event's body. */
export const isPlainRecord = (value: unknown): value is JsonRecord => isRecord(value) && !Array.isArray(value);
/**
 * Number.isFinite as a type guard: true only for a finite number. Its false branch also excludes NaN and the
 * infinities, which are numbers: use it where the false branch does not read the value as a number.
 */
export const finite = (value: unknown): value is number => Number.isFinite(value);
/** A list's items, or none for anything that is not an array (Array.isArray's `any[]` kept as `unknown[]`). */
export function list(value: unknown): readonly unknown[] {
  return Array.isArray(value) ? value : [];
}
/** A store event's `detail.source` (which store wrote), or undefined for an event without one. */
export function eventDetailSource(event: Event): unknown {
  const detail = "detail" in event ? event.detail : undefined;
  return isRecord(detail) ? detail.source : undefined;
}
/** A `storage` event's key (null when the whole storage was cleared), or undefined for an event without one. */
export function storageEventKey(event: Event): unknown {
  return "key" in event ? event.key : undefined;
}
/** A field read by name where no type lists it (one the API's spec omits, an error's): `value[key]` for an object, else undefined. */
export const fieldOf = (value: unknown, key: string): unknown => (isRecord(value) ? value[key] : undefined);
/** JSON.parse of a value read as text, as JSON.parse reads it (its argument is converted with String; throws alike). */
export function parseJson(text: unknown): unknown {
  return JSON.parse(String(text));
}

/**
 * Enrich Layer's Person API response, once known to be a non-array object. A boundary: the API's fields are not
 * checked one by one here; every reader treats each as possibly missing or of another type (str, arr, finite).
 */
export const personProfileOf = (record: JsonRecord): LooseObject<PersonResponse> => record as LooseObject<PersonResponse>;
/** The Company API's response, once known to be a non-array object; the same boundary as personProfileOf. */
export const companyProfileOf = (record: JsonRecord): LooseObject<CompanyResponse> => record as LooseObject<CompanyResponse>;

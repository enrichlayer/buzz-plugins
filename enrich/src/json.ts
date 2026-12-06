// ---------------------------------------------------------------------------------------------------------------
// JSON as it enters, beyond the standard's narrowing (src/standard/json.ts): store events, and the API's responses.

import type { CompanyProfile, JsonRecord, PersonProfile } from "./types";
import { isObject } from "./standard/json";

/** A store event's `detail.source` (which store wrote), or undefined for an event without one. */
export function eventDetailSource(event: Event): unknown {
  const detail = "detail" in event ? event.detail : undefined;
  return isObject(detail) ? detail.source : undefined;
}
/** A `storage` event's key (null when the whole storage was cleared), or undefined for an event without one. */
export function storageEventKey(event: Event): unknown {
  return "key" in event ? event.key : undefined;
}

/**
 * Enrich Layer's Person API response, once known to be a non-array object. A boundary: the API's fields are not
 * checked one by one here; every reader treats each as possibly missing or of another type (str, arr, isFiniteNumber).
 */
export const personProfileOf = (record: JsonRecord): PersonProfile => record as PersonProfile;
/** The Company API's response, once known to be a non-array object; the same boundary as personProfileOf. */
export const companyProfileOf = (record: JsonRecord): CompanyProfile => record as CompanyProfile;

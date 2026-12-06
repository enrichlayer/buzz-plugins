// Formats every part of Coding controls checks: the choice marker, prompt and option IDs, event IDs.

export const MARKER = "enrichlayer.choice.v1";
export const MARKER_RE = /(?:^|\n)<!-- enrichlayer\.choice\.v1 (\S+) -->\s*$/;
export const ID = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/;
export const OPTION = /^[a-z][a-z0-9_-]{0,31}$/;
export const HEX_64 = /^[0-9a-f]{64}$/;

/** Whether a string is a 64-hex event ID (lowercase). */
export function isHex64(value: string | undefined): value is string {
  return value !== undefined && HEX_64.test(value);
}

// Formats every part of Coding controls checks: the choice marker, prompt and option IDs, event IDs.

export const MARKER = "enrichlayer.choice.v1";
export const MARKER_RE = /(?:^|\n)<!-- enrichlayer\.choice\.v1 (\S+) -->\s*$/;
export const ID = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/;
export const OPTION = /^[a-z][a-z0-9_-]{0,31}$/;
export const HEX_64 = /^[0-9a-f]{64}$/;

/** Whether a value reads as a 64-hex event ID (HEX_64.test reads any value as text, as the plugin always has). */
export function isHex64(value: unknown): value is string {
  return HEX_64.test(value);
}

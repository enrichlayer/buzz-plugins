// Limits shared by the selection, the marker it is sent with and the checks against the signed source.

export const HEX_64 = /^[0-9a-f]{64}$/;
export const MAX_SELECTION = 2_000;
export const MAX_COMMENT = 4_000;
/** Characters of surrounding prose kept on each side of a selection. */
export const CONTEXT = 120;

// A selection that sits inside one rendered code block is anchored to the
// fenced source rather than to surrounding prose: the fence body is immutable
// between edits, so line numbers resolve exactly, while quote/context
// heuristics would have to guess at whitespace and repetition.
export const MAX_CODE = 8_000;
export const MAX_CODE_LINES = 400;
export const MAX_LINE = 200_000;
export const MAX_LANGUAGE = 32;

// The plugin's own readings of values it wrote itself or caught: the standard (./standard/json, ./standard/errors)
// has the rest.

/** An Error's message, else the fallback text (whatever else was thrown). */
export function errorMessageOr(cause: unknown, fallback: string): string {
  return cause instanceof Error ? cause.message : fallback;
}

/** The strings of a JSON array the plugin wrote itself (JSON.stringify of a list of strings). */
export function parseStringList(text: string): string[] {
  const value = JSON.parse(text);
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === "string") : [];
}

/** The lists of strings in a JSON array of lists the plugin wrote itself (JSON.stringify of string tuples). */
export function parseStringLists(text: string): string[][] {
  const value = JSON.parse(text);
  return Array.isArray(value)
    ? value.filter((item): item is string[] => Array.isArray(item) && item.every((entry) => typeof entry === "string")) : [];
}

const OPEN_STATE_FILTER = { state: { type: { nin: ["completed", "canceled"] } } };

/**
 * The list/board read for a scope: `team` null is "My issues" (the viewer's assigned issues),
 * otherwise { id, name } of one team. A search stays workspace-wide in My issues and keeps to
 * the team in a team scope.
 */
export function browseRequest({ term = "", includeClosed = false, team = null }) {
  const teamFilter = team ? { team: { id: { eq: team.id } } } : null;
  if (term) return { query: "search", variables: teamFilter ? { term, filter: teamFilter } : { term } };
  const filter = { ...teamFilter, ...(includeClosed ? {} : OPEN_STATE_FILTER) };
  return { query: team ? "teamIssues" : "assigned", variables: { filter } };
}

/** The most issues one list or board view reads; the pages after the first load on their own up to it. */
export const BROWSE_ISSUE_LIMIT = 1_000;

/** A browse read's issue connection: the search results, a team's issues or the viewer's assigned issues. */
export function browseConnection(query, data) {
  return query === "search" ? data.searchIssues : query === "teamIssues" ? data.issues : data.viewer.assignedIssues;
}

/** Text folded for matching: lower case, accents dropped ("Café" matches "cafe"). */
export function foldSearchText(value) {
  return String(value ?? "").normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
}

/**
 * The instant search over issues already on this device, ranked: identifier exact ("GRO-1449" or
 * "1449") 0, title prefix 1, a word that starts with the term 2, anywhere 3. Every word of the term
 * must appear in the identifier, title, labels, project or assignee. Equal ranks keep their order.
 */
export function instantSearch(issues, term) {
  const folded = foldSearchText(term).trim();
  if (!folded) return [];
  const words = folded.split(/\s+/);
  const ranked = [];
  issues.forEach((issue, index) => {
    const identifier = foldSearchText(issue.identifier);
    const title = foldSearchText(issue.title);
    const haystack = [identifier, title, ...(issue.labels?.nodes ?? []).map((label) => label?.name),
      issue.project?.name, issue.assignee?.displayName].map(foldSearchText).join("\n");
    if (!words.every((word) => haystack.includes(word))) return;
    const rank = identifier === folded || identifier.split("-").at(-1) === folded ? 0
      : title.startsWith(folded) ? 1
        : words.every((word) => new RegExp(`(^|[^\\p{L}\\p{N}])${word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`, "u").test(haystack)) ? 2 : 3;
    ranked.push({ issue, rank, index });
  });
  return ranked.sort((a, b) => a.rank - b.rank || a.index - b.index).map((item) => item.issue);
}

/** A text split where it matches the search's words, accent- and case-insensitive: [{ text, match }]. */
export function highlightParts(text, term) {
  const value = String(text ?? "");
  const words = foldSearchText(term).trim().split(/\s+/).filter(Boolean);
  if (!words.length || !value) return [{ text: value, match: false }];
  // The folded text keeps, for each of its characters, the index of the original character.
  let folded = "";
  const origin = [];
  for (let index = 0; index < value.length;) {
    const char = String.fromCodePoint(value.codePointAt(index));
    const piece = foldSearchText(char);
    for (let i = 0; i < piece.length; i++) origin.push(index);
    folded += piece;
    index += char.length;
  }
  origin.push(value.length);
  const marked = new Array(value.length).fill(false);
  for (const word of words) {
    for (let at = folded.indexOf(word); at !== -1; at = folded.indexOf(word, at + word.length)) {
      for (let i = origin[at]; i < origin[at + word.length]; i++) marked[i] = true;
    }
  }
  const parts = [];
  for (let index = 0; index < value.length; index++) {
    const last = parts.at(-1);
    if (last && last.match === marked[index]) last.text += value[index];
    else parts.push({ text: value[index], match: marked[index] });
  }
  return parts;
}

/**
 * A team filter typed at the start of a search: a team's key and a colon ("GRO: utm", any case) among
 * `teams`. Returns { team, rest } with the text after the colon, or null (an unknown key stays text).
 */
export function parseTeamToken(text, teams) {
  const match = /^\s*([A-Za-z][A-Za-z0-9]*):\s*([\s\S]*)$/.exec(String(text ?? ""));
  if (!match) return null;
  const team = (teams ?? []).find((item) => item.key && item.key.toLowerCase() === match[1].toLowerCase());
  return team ? { team, rest: match[2] } : null;
}

/** Linear's server results that the instant results do not already show, deduplicated by id, in server order. */
export function moreFromLinear(instant, server) {
  const seen = new Set(instant.map((issue) => issue.id));
  return (server ?? []).filter((issue) => issue?.id && !seen.has(issue.id) && seen.add(issue.id));
}

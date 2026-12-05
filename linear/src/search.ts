// What the list and board read for a scope, the instant search over issues already on this device, its highlights,
// the team filter typed into the search, and Linear's own search results beside the instant ones.
import type { BrowseQuery, Connection, Issue, QueryData } from "./types";

/** The IssueFilter a browse read sends: one team's issues, open issues only, or both. */
export interface IssueFilter {
  team?: { id: { eq: string } };
  state?: { type: { nin: string[] } };
}

/** A browse read: which query (QUERIES) and its variables. */
export interface BrowseRequest {
  query: BrowseQuery;
  variables: { term?: string; filter?: IssueFilter };
}

/** The fields of any browse read's data that browseConnection picks from. */
interface BrowseFields {
  searchIssues?: Connection<Issue>;
  issues?: Connection<Issue>;
  viewer: { assignedIssues?: Connection<Issue> };
}

/** An issue as the instant search reads it. */
export type SearchableIssue = Pick<Issue, "identifier" | "title" | "labels" | "project" | "assignee">;

/** A piece of highlighted text: whether it matches the search. */
export interface HighlightPart {
  text: string;
  match: boolean;
}

const OPEN_STATE_FILTER = { state: { type: { nin: ["completed", "canceled"] } } };

/**
 * The list/board read for a scope: `team` null is "My issues" (the viewer's assigned issues),
 * otherwise { id, name } of one team. A search stays workspace-wide in My issues and keeps to
 * the team in a team scope.
 */
export function browseRequest({ term = "", includeClosed = false, team = null }: { term?: string; includeClosed?: boolean; team?: { id: string } | null }): BrowseRequest {
  const teamFilter = team ? { team: { id: { eq: team.id } } } : null;
  if (term) return { query: "search", variables: teamFilter ? { term, filter: teamFilter } : { term } };
  const filter = { ...teamFilter, ...(includeClosed ? {} : OPEN_STATE_FILTER) };
  return { query: team ? "teamIssues" : "assigned", variables: { filter } };
}

/** The most issues one list or board view reads; the pages after the first load on their own up to it. */
export const BROWSE_ISSUE_LIMIT = 1_000;

/**
 * A browse read's issue connection: the search results, a team's issues or the viewer's assigned issues. The
 * signature says what callers rely on: `data` answers `query` (one browseRequest chose both, which TypeScript cannot
 * follow through the read); given another query's data, the body returns undefined as it always has.
 */
export function browseConnection<Q extends BrowseQuery>(query: Q, data: QueryData[Q]): Connection<Issue>;
export function browseConnection(query: BrowseQuery, data: BrowseFields): Connection<Issue> | undefined {
  return query === "search" ? data.searchIssues : query === "teamIssues" ? data.issues : data.viewer.assignedIssues;
}

/** Text folded for matching: lower case, accents dropped ("Café" matches "cafe"). */
export function foldSearchText(value: unknown): string {
  return String(value ?? "").normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
}

/**
 * The instant search over issues already on this device, ranked: identifier exact ("GRO-1449" or
 * "1449") 0, title prefix 1, a word that starts with the term 2, anywhere 3. Every word of the term
 * must appear in the identifier, title, labels, project or assignee. Equal ranks keep their order.
 */
export function instantSearch<T extends SearchableIssue>(issues: readonly T[], term: string): T[] {
  const folded = foldSearchText(term).trim();
  if (!folded) return [];
  const words = folded.split(/\s+/);
  const ranked: { issue: T; rank: number; index: number }[] = [];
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
export function highlightParts(text: unknown, term: string): HighlightPart[] {
  const value = String(text ?? "");
  const words = foldSearchText(term).trim().split(/\s+/).filter(Boolean);
  if (!words.length || !value) return [{ text: value, match: false }];
  // The folded text keeps, for each of its characters, the index of the original character.
  let folded = "";
  const origin: number[] = [];
  for (let index = 0; index < value.length;) {
    // index is inside value, so codePointAt has a code point there: ?? 0 only tells TypeScript so.
    const char = String.fromCodePoint(value.codePointAt(index) ?? 0);
    const piece = foldSearchText(char);
    for (let i = 0; i < piece.length; i++) origin.push(index);
    folded += piece;
    index += char.length;
  }
  origin.push(value.length);
  const marked = new Array<boolean>(value.length).fill(false);
  for (const word of words) {
    for (let at = folded.indexOf(word); at !== -1; at = folded.indexOf(word, at + word.length)) {
      for (let i = origin[at]; i < origin[at + word.length]; i++) marked[i] = true;
    }
  }
  const parts: HighlightPart[] = [];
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
export function parseTeamToken<T extends { key?: string }>(text: unknown, teams: readonly T[] | null | undefined): { team: T; rest: string } | null {
  const match = /^\s*([A-Za-z][A-Za-z0-9]*):\s*([\s\S]*)$/.exec(String(text ?? ""));
  if (!match) return null;
  const team = (teams ?? []).find((item) => item.key && item.key.toLowerCase() === match[1].toLowerCase());
  return team ? { team, rest: match[2] } : null;
}

/** Linear's server results that the instant results do not already show, deduplicated by id, in server order. */
export function moreFromLinear<T extends { id: string }>(instant: readonly { id: string }[], server: readonly T[] | null | undefined): T[] {
  const seen = new Set(instant.map((issue) => issue.id));
  return (server ?? []).filter((issue) => issue?.id && !seen.has(issue.id) && seen.add(issue.id));
}

/** How long a server search result is reused before it is read again in the background. */
export const SEARCH_CACHE_MS = 3 * 60 * 1000;
/** How long typing must pause before Linear's server is searched. */
export const SEARCH_DEBOUNCE_MS = 300;

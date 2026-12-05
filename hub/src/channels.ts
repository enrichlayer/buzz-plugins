// ---- Browse channels (moved from Setup): stock Buzz finds an unjoined channel only through Search ----
const BROWSABLE_TYPES: ReadonlySet<string> = new Set(["stream", "forum"]);

/**
 * A channel in the relay's open-channel directory or the viewer's own list (Buzz's ChannelSummary and the
 * directory reads of newer hosts), as far as Browse channels reads it: every field may be missing.
 */
export interface DirectoryChannel {
  readonly id?: string;
  readonly name?: string;
  readonly description?: string | null;
  readonly archived?: boolean;
  readonly channelType?: string;
  readonly viewerMembership?: { readonly joined?: boolean } | null;
}

/** One Browse channels row. */
export interface DirectoryRow {
  id: string;
  name: string;
  description: string;
  joined: boolean;
  members?: number;
}

/**
 * Rows for Browse channels: every open stream or forum channel in the relay's directory, joined state
 * from the viewer's own list, member counts when known, filtered by `query` (name or description),
 * unjoined first, then by name.
 */
export function directoryRows(directory: readonly (DirectoryChannel | null | undefined)[] | null | undefined, joinedIds: ReadonlySet<string> | readonly string[] | null | undefined,
  counts: ReadonlyMap<string, unknown> | null | undefined, query = ""): DirectoryRow[] {
  const needle = query.trim().toLowerCase();
  const joined = joinedIds instanceof Set ? joinedIds : new Set(joinedIds ?? []);
  const rows: DirectoryRow[] = [];
  const seen = new Set<string>();
  for (const channel of directory ?? []) {
    if (!channel?.id || seen.has(channel.id) || channel.archived) continue;
    if (channel.channelType && !BROWSABLE_TYPES.has(channel.channelType)) continue;
    seen.add(channel.id);
    const name = channel.name || channel.id;
    const description = channel.description ?? "";
    if (needle && !`${name}\n${description}`.toLowerCase().includes(needle)) continue;
    const members = counts?.get?.(channel.id);
    rows.push({ id: channel.id, name, description, joined: joined.has(channel.id), ...(typeof members === "number" ? { members } : {}) });
  }
  return rows.sort((a, b) => Number(a.joined) - Number(b.joined) || a.name.localeCompare(b.name));
}

/** The ids of channels the viewer belongs to, from the session's own list. */
export function joinedChannelIds(list: { readonly channels?: readonly (DirectoryChannel | null | undefined)[] } | null | undefined) {
  const ids = new Set<string>();
  for (const channel of list?.channels ?? []) {
    if (!channel?.id) continue;
    if (channel.viewerMembership && channel.viewerMembership.joined === false) continue;
    ids.add(channel.id);
  }
  return ids;
}

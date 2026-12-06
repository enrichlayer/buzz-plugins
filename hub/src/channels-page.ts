// Browse channels (moved from Setup): reads the relay's open-channel directory, the same read Search uses, so a new
// member can see and join channels without guessing names.
import type { RelaySnapshot } from "@buzz/author";
import type { ChangeEvent, ReactNode } from "react";
import type { DirectoryChannel, DirectoryRow } from "./channels";
import type { Notice } from "./controls";
import type { HubApp } from "./runtime";
import { directoryRows, joinedChannelIds } from "./channels";
import { button, muted } from "./controls";
import { errText } from "./diagnostics";
import { HUB_STYLES } from "./styles";
import { isObject } from "./standard/json";

/** The channel reads Browse channels uses: Buzz's session.channels, with the directory reads of newer hosts. */
interface ChannelQueries {
  list?(): ChannelList;
  subscribeList?(listener: () => void): () => void;
  browseDirectory?(): readonly DirectoryChannel[];
  openDirectory?(): readonly DirectoryChannel[];
  subscribeDirectory?(listener: () => void): () => void;
  readDirectory?(options: { signal: AbortSignal }): Promise<Readonly<{ partial?: boolean }> | undefined>;
  directoryComplete?(): boolean;
  readMemberCounts?(ids: readonly string[], options: { signal: AbortSignal }): Promise<Readonly<{ counts?: Iterable<readonly [string, unknown]> }> | undefined>;
  ensureList?(): void;
  refreshList?(): void;
}

/** The viewer's own channel list, as Browse channels reads it. */
type ChannelList = Readonly<{ status?: string; channels: readonly (DirectoryChannel | null | undefined)[] }>;

// What Browse channels reads where Buzz has no relay or no channel reads: the same values on every call.
const noSubscribe = () => () => {};
const EMPTY_CONNECTION: Readonly<{ status: "unavailable"; scope?: undefined }> = Object.freeze({ status: "unavailable" });
const EMPTY_CHANNELS: ChannelList = Object.freeze({ channels: Object.freeze([]) });
const EMPTY_DIRECTORY: readonly DirectoryChannel[] = Object.freeze([]);
const emptyConnection = () => EMPTY_CONNECTION;
const emptyChannels = () => EMPTY_CHANNELS;
const emptyDirectory = () => EMPTY_DIRECTORY;

export function createChannelsPage({ hub, buzz }: HubApp) {
  const { React, h } = hub;
  return function ChannelsPage() {
    const relay = buzz.getRelay();
    const connection = React.useSyncExternalStore<RelaySnapshot | typeof EMPTY_CONNECTION>(relay?.subscribe ?? noSubscribe, relay?.snapshot ?? emptyConnection, relay?.snapshot ?? emptyConnection);
    const session = connection?.status === "ready" ? connection.session : null;
    const queries: ChannelQueries | null = session?.channels ?? null;
    const list = React.useSyncExternalStore<ChannelList>(queries?.subscribeList ?? noSubscribe, queries?.list ?? emptyChannels, queries?.list ?? emptyChannels);
    const browse = queries?.browseDirectory ?? queries?.openDirectory ?? emptyDirectory;
    const subscribeDirectory = React.useMemo(() => {
      if (!queries) return noSubscribe;
      return (listener: () => void) => {
        const offList = queries.subscribeList?.(listener);
        const offDirectory = queries.subscribeDirectory?.(listener);
        return () => { offList?.(); offDirectory?.(); };
      };
    }, [queries]);
    const directory = React.useSyncExternalStore(subscribeDirectory, browse, browse);
    const [read, setRead] = React.useState({ loading: false, done: false, partial: false, error: "" });
    const [attempt, setAttempt] = React.useState(0);
    const [counts, setCounts] = React.useState<Map<string, unknown> | null>(null);
    const [query, setQuery] = React.useState("");
    const [busy, setBusy] = React.useState("");
    const [notice, setNotice] = React.useState<Notice | null>(null);
    const listReady = !list?.status || list.status === "ready";
    const supported = Boolean(queries?.readDirectory);
    React.useEffect(() => { queries?.ensureList?.(); }, [queries]);
    React.useEffect(() => {
      if (!queries?.readDirectory || !listReady) return undefined;
      const controller = new AbortController();
      setRead({ loading: true, done: false, partial: false, error: "" });
      queries.readDirectory({ signal: controller.signal }).then(
        (result) => { if (!controller.signal.aborted) setRead({ loading: false, done: true, partial: Boolean(result?.partial), error: "" }); },
        (error: unknown) => { if (!controller.signal.aborted) setRead({ loading: false, done: false, partial: false, error: errText(error) }); });
      return () => controller.abort();
    }, [queries, listReady, attempt]);
    // An access change empties a finished read's directory without ending the session: read it again.
    const stale = read.done && !read.loading && queries?.directoryComplete?.() === false;
    React.useEffect(() => { if (stale) setAttempt((v) => v + 1); }, [stale]);
    const directoryIds = React.useMemo(() => (directory ?? []).filter((c): c is DirectoryChannel & { id: string } => !!c?.id && !c.archived).map((c) => c.id), [directory]);
    const directoryKey = directoryIds.join(",");
    React.useEffect(() => {
      if (!queries?.readMemberCounts || read.loading || directoryIds.length === 0) return undefined;
      const controller = new AbortController();
      queries.readMemberCounts(directoryIds, { signal: controller.signal }).then(
        (result) => { if (!controller.signal.aborted && result?.counts) setCounts(new Map(result.counts)); }, () => {});
      return () => controller.abort();
    }, [queries, directoryKey, read.loading]);
    const joined = React.useMemo(() => joinedChannelIds(list), [list]);
    const rowsShown = React.useMemo(() => directoryRows(directory, joined, counts, query), [directory, joined, counts, query]);
    const allRows = React.useMemo(() => directoryRows(directory, joined, null), [directory, joined]);
    const unjoined = allRows.filter((r) => !r.joined).length;
    const scope = () => {
      const s = connection?.scope ?? "";
      const at = s.lastIndexOf(":");
      return at > 0 ? { communityOrigin: s.slice(0, at), viewer: s.slice(at + 1) } : null;
    };
    async function open(row: DirectoryRow) {
      setNotice(null);
      const sc = scope();
      if (!sc) return setNotice({ kind: "alert", text: `Buzz could not open ${row.name} from here. Search for it by name instead.` });
      const failed = await buzz.openTarget({ kind: "conversation", scope: sc, channelId: row.id }, row.name);
      if (failed) setNotice({ kind: "alert", text: failed });
    }
    async function join(row: DirectoryRow) {
      setNotice(null);
      const lifecycle = session?.channelLifecycle;
      if (!lifecycle?.available || typeof lifecycle.run !== "function") return setNotice({ kind: "alert", text: `This Buzz can't join from here. Open ${row.name} and use its Join button.` });
      setBusy(row.id);
      try {
        await lifecycle.run("join", row.id);
        queries?.refreshList?.();
        queries?.ensureList?.();
        setNotice({ kind: "status", text: `Joined ${row.name}.` });
      } catch (error) {
        setNotice(isObject(error) && error.name === "ChannelLifecycleUnconfirmed"
          ? { kind: "status", text: `Buzz sent the request to join ${row.name} but has not confirmed it yet. Check the sidebar in a moment before trying again.` }
          : { kind: "alert", text: `Could not join ${row.name}: ${errText(error)}` });
      } finally {
        setBusy("");
      }
    }
    let body: ReactNode;
    if (!session) body = h("p", { role: "status" }, "Connecting to the community…");
    else if (!supported) body = h("p", { role: "status" }, "This version of Buzz does not let plugins list channels. Use Search and type part of a channel's name.");
    else if (!listReady && (list.status === "error" || list.status === "unavailable")) {
      body = h("div", { role: "alert" }, "Buzz could not load your channels yet. ",
        h("button", { ...button(), onClick: () => { queries?.refreshList?.(); queries?.ensureList?.(); } }, "Try again"));
    } else if (read.error && rowsShown.length === 0) {
      body = h("div", { role: "alert" }, `Could not read the channel list: ${read.error} `, h("button", { ...button(), onClick: () => setAttempt((v) => v + 1) }, "Try again"));
    } else if (rowsShown.length === 0) {
      body = h("p", { role: "status" }, !read.done || stale || !listReady ? "Reading the channel list…" : query.trim() ? `No channel matches “${query.trim()}”.` : "This community has no open channels.");
    } else {
      body = h("ul", { "aria-label": "Channels" }, rowsShown.map((row) => h("li", { key: row.id, "data-joined": String(row.joined), "data-channel": row.id },
        h("div", null,
          h("h2", null, "#", row.name, " ", row.joined ? h("span", { "data-el-badge": "success" }, "Joined") : null),
          h("p", null, row.description || "No description."),
          typeof row.members === "number" ? h("p", null, row.members === 1 ? "1 member" : `${row.members} members`) : null),
        row.joined
          ? h("button", { ...button(), onClick: () => open(row) }, "Open")
          : h("div", { style: { display: "flex", gap: ".5rem", flexWrap: "wrap" } },
              h("button", { ...button(), disabled: Boolean(busy), onClick: () => open(row) }, "Preview"),
              h("button", { ...button(true), disabled: Boolean(busy), onClick: () => join(row) }, busy === row.id ? "Joining…" : "Join")))));
    }
    return h("section", { "data-el-hub": "", "data-el-page-stack": "" },
      h("style", null, HUB_STYLES),
      h("header", { "data-el-page-header": "" }, h("div", null,
        h("h1", { "data-el-page-title": "" }, "Browse channels"),
        h("p", { "data-el-page-description": "" }, "Preview an open channel or join it to add it to your sidebar."))),
      h("div", { style: { display: "flex", flexWrap: "wrap", gap: ".5rem", alignItems: "center" } },
        h("input", { type: "search", placeholder: "Filter by name or description", "aria-label": "Filter channels", value: query, style: { flex: "1 1 16rem", minWidth: 0 }, onChange: (e: ChangeEvent<HTMLInputElement>) => setQuery(e.target.value) }),
        h("small", { style: muted, "aria-live": "polite" }, supported && session && read.done && listReady && !stale ? `${allRows.length} channels · ${unjoined} not joined${read.partial ? " · list may be incomplete" : ""}` : ""),
        supported && session ? h("button", { ...button(), disabled: read.loading, onClick: () => setAttempt((v) => v + 1) }, read.loading ? "Reading…" : "Refresh") : null),
      body,
      notice ? h("p", { role: notice.kind === "alert" ? "alert" : "status" }, notice.text) : null);
  };
}

// Standups in Buzz: the standup card that draws a standup message, the composer's Check in / Check out / Team status
// actions with the check-in dialog, and the Standups page with the team's roster above the channel. One closure over
// ctx, as the plugin has always been: the views share the chosen channel, the integration event and the check-in
// status through it.
import type { ChangeEvent, Dispatch, KeyboardEvent, ReactNode, SetStateAction, SyntheticEvent } from "react";
import { deliver } from "./delivery";
import BUZZ_COMPONENT_CSS from "./standard/buzz-components.css?raw";
import { isObject, parseJson } from "./standard/json";
import { linearIssueReferenceFromUrl, linearMessageReferences } from "./standard/linear-links";
import {
  CHECKED_OUT,
  eventTag,
  eventTags,
  fields,
  heading,
  isBlockersTitle,
  saysNoBlockers,
  standupSections,
} from "./sections";
import type { ClaimedMessage } from "./standard/shared-slots";
import { CLAIMS_KEY, INTEGRATION_CHANGED, PREVIEW_KEY } from "./standard/shared-slots";
import { readStored, writeStored } from "./standard/storage";
import { CSS, STANDUPS_NATIVE_CSS, styles } from "./styles";
import type {
  CheckInStatus,
  HostChannel,
  HostContext,
  HostMessage,
  HostProfile,
  PanelState,
  RelaySession,
  RosterHistory,
  RosterPanel,
  RosterPerson,
  VisibleEvent,
} from "./types";
import { listIncludes } from "./types";

/** Defined by plugin.js's generated version block (VERSIONING.md), which the build puts above this code. */
declare function announceVersion(): void;

/** A roster time (Unix seconds) as a Date, or the falsy time itself when there is none. */
const fromSeconds = (seconds: number | null | undefined): Date | 0 | null | undefined => seconds && new Date(seconds*1000);

export function apply(ctx: HostContext) {
  announceVersion();
  const React = ctx.react;
  const {createElement:h,useEffect,useState,useRef} = React;
  const conversation = ctx.conversation;
  const sheet = document.createElement("style");
  sheet.textContent = CSS + BUZZ_COMPONENT_CSS + STANDUPS_NATIVE_CSS;
  document.head.appendChild(sheet);
  ctx.effect?.(() => () => sheet.remove());
  const choices = new WeakMap<RelaySession, string>();
  const storageKey = (scope: string) => "enrichlayer.standups.channel:" + scope;
  function joined(session: RelaySession) {
    const channels: readonly HostChannel[] = session?.channels?.list()?.channels ?? [];
    return channels.filter(c => !c.cached &&
      (c.viewerMembership?.joined ?? listIncludes(c.members, session.viewer)) &&
      !c.hidden && !c.metadataPending && (!c.channelType || c.channelType === "stream"));
  }
  function dailyChannel(session = ctx.relay?.snapshot()?.session) {
    if (!session) return null;
    const connection = ctx.relay?.snapshot();
    const scope = session === connection?.session ? connection.scope : session.scope;
    let choice: string | null | undefined = choices.get(session);
    if (!choice && scope) choice = readStored(storageKey(scope));
    const channels = joined(session).filter(c => choice ? c.id === choice : c.name === "team-daily");
    return channels.length === 1 ? channels[0] : null;
  }

  const notify = () => window.dispatchEvent(new window.Event(INTEGRATION_CHANGED));
  const subscribe = (listener: () => void) => {
    window.addEventListener(INTEGRATION_CHANGED, listener);
    return () => window.removeEventListener(INTEGRATION_CHANGED, listener);
  };
  function sections(message: ClaimedMessage, dailyId = dailyChannel()?.id) {
    return standupSections(message, dailyId);
  }
  /** The plain button that shows or hides a list (the card's Linear issues, the roster's team). */
  const disclosure = (expanded: boolean, setExpanded: (next: boolean) => void, ...label: ReactNode[]) =>
    h("button", { type: "button", style: styles.button, "aria-expanded": expanded, onClick: () => setExpanded(!expanded) },
      ...label);

  function StandupCard({ message, open }: { message: HostMessage; open?: ((target: string) => boolean) | undefined }) {
    const [expanded, toggle] = useState(false);
    const IssuePreview = React.useSyncExternalStore(subscribe, () => window[PREVIEW_KEY]);
    const parts = sections(message);
    if (!parts) return message.content;
    // A link written <url> (Buzz's own "no preview", what removing a link's preview writes) is no reference.
    const refs = linearMessageReferences(message.content);
    const linked = new Set(refs.filter(r => r.workspace).map(r => r.id));
    const issues = refs.filter(r => r.workspace || (IssuePreview && !linked.has(r.id)));
    const title = "Linear issues";
    return h("div", { className: "el-daily", "data-el-linear": "" }, h("article", { "aria-label": "Standup" },
      h("section", null, parts.map(({ title, lines }, i) => {
        const content = lines.join("\n").trim().replace(/^• +/gm,"- ")
          .replace(/(^|[ (])https:\/\/linear\.app\/[a-z0-9_-]+\/issue\/[a-z][a-z0-9]*-\d+(?:\/[a-z0-9-]+)?(?=[)\s]|$)/gi,
            (match: string, prefix: string, offset: number, source: string) => {
              const url = match.slice(prefix.length);
              const ref = linearIssueReferenceFromUrl(url);
              if (!ref || source.includes("`") || source[offset-1] === "]" ||
                  !linked.has(ref.id)) return match;
              return prefix+"["+ref.id+"]("+url+")";
            });
        const blocked = isBlockersTitle(title) && content && !saysNoBlockers(content);
        return h("div", { key: i, className: blocked ? "el-blocked" : "" },
          title && h("strong", { className: "el-caption" }, title),
          conversation.ui?.Markdown ? h(conversation.ui.Markdown, { content, openLink: open })
            : h("div", { style: { whiteSpace: "pre-wrap" } }, content));
      })),
      issues.length > 0 && h("aside", null,
        h("strong", { className: "el-caption" }, title),
        disclosure(expanded, toggle, title, expanded ? " ▴" : " ▾"),
        h("div", null, issues.map(({ id, workspace }) => {
          const url = workspace && "https://linear.app/" + workspace + "/issue/" + id;
          return h("div", { key: workspace + "/" + id, className: "el-ticket" },
            IssuePreview && h(IssuePreview, { id, workspaces: [workspace ?? null], open }),
            url ? h("a", { href: url, "data-el-linear-preview": "", target: "_blank", rel: "noopener noreferrer",
              onClick: e => { if (!e.metaKey && !e.ctrlKey && open?.(url)) e.preventDefault(); } }, id)
              : null);
        })))));
  }

  const Status = React.createContext<CheckInStatus | null>(null);
  function StandupForm({ session, dailyId }: { session: RelaySession; dailyId: string }) {
    const status = React.useContext(Status);
    const checked = status?.id === dailyId && status.checked;
    const action = (label: string, hint: string, path: string, fn: () => void, primary?: boolean) => h("button", {
      type:"button",style:styles.button,className:"el-action"+(primary?" el-primary":""),
      disabled:busy,onClick:fn,title:hint,
    },h("svg",{viewBox:"0 0 24 24",fill:"none",stroke:"currentColor",strokeWidth:1.8,
      strokeLinecap:"round",strokeLinejoin:"round","aria-hidden":true},h("path",{d:path})),
      h("span",null,h("strong",null,label),h("small",null,hint)));
    const channelName = dailyChannel(session)?.name;
    const dialog = useRef<HTMLDialogElement>(null);
    // The wait for the relay's answer to a post, stopped if the form goes away first.
    const waiting = useRef<AbortController | null>(null);
    useEffect(() => () => waiting.current?.abort(), []);
    const [values, set] = useState(["", "", ""]);
    const [busy, pending] = useState(false);
    const [error, fail] = useState("");
    function update(index: number, value: string) {
      set(old => old.map((v, i) => i === index ? value : v));
      fail("");
    }
    const [checkout, mode] = useState(false);
    // Today and Blockers are required to check in.
    const incomplete = !values[0].trim() || !values[2].trim();
    async function post() {
      if (busy || !checkout && incomplete) return;
      if (!checkout && values.some(value => value.trim().split("\n").some(line => heading.test(line)))) {
        fail("Remove repeated section headings from your answers.");
        return;
      }
      pending(true);
      try {
        if (dailyChannel(session)?.id !== dailyId) throw new Error("Channel changed");
        waiting.current = new AbortController();
        await deliver(session.outbox, () => session.messages.send(dailyId, checkout ? CHECKED_OUT : fields.flatMap((title, i) =>
          values[i].trim() ? ["**" + title + "**\n" + values[i].trim()] : []).join("\n\n")), waiting.current.signal);
        dialog.current?.close();
        if (!checkout) set(["", "", ""]);
        fail("");
      } catch {
        fail("Couldn’t confirm delivery. Check the channel before retrying.");
      } finally { pending(false); }
    }
    const button = (label: string, onClick: () => void, disabled = busy, primary = false) =>
      h("button", { type: "button", style: styles.button, className: primary ? "el-primary" : "", disabled, onClick }, label);
    // dialog.current?: the dialog is drawn with the buttons that call these, so it is always there.
    function show(out: boolean) { mode(out); fail(""); dialog.current?.showModal(); }
    return h("div", { "data-el-linear": "", className:"el-daily-tools" },
      action(checked?"Update standup":"Check in","Share your plan and blockers",
        "M4 20l1-5L17 3l4 4L9 19z M14 6l4 4",()=>show(false),!checked),
      action("Check out","Mark your day complete",
        "M2 19h20 M6 16a6 6 0 0112 0 M12 2v5 M9 5l3 3 3-3 M3 10l2 2 M21 10l-2 2",()=>show(true),checked),
      !status && conversation.ui?.Workspace && ctx.navigation && action("Team status","Open the team page",
        "M16 21v-2a4 4 0 00-4-4H6a4 4 0 00-4 4v2 M13 7a4 4 0 11-8 0 4 4 0 018 0z M22 21v-2a4 4 0 00-3-3.87 M16 3.13a4 4 0 010 7.75",
        () => ctx.navigation.open({version:1,kind:"page",pluginId:"enrichlayer.standups",pageId:"daily"})),
      h("dialog", { ref: dialog, className: "el-checkin", "aria-label": checkout ? "Check out" : "Daily standup",
        onCancel: (e: SyntheticEvent<HTMLDialogElement>) => { if (busy) e.preventDefault(); },
        onKeyDown: (e: KeyboardEvent<HTMLDialogElement>) => e.stopPropagation() },
        h("small", null, "# " + channelName), h("h2", null, checkout ? "Check out for today?" : "Daily standup"),
        checkout ? h("p", null, "This posts “Checked out” to " + channelName + ".") : h(React.Fragment, null,
        h("small", null, "Write in your own words. Issue links are optional."),
        fields.map((title, i) => h("label", { key: title }, title, i === 1 && " (optional)",
          h("textarea", { rows: i ? 2 : 3, value: values[i], required: i !== 1, disabled: busy,
            placeholder: ["What are you working on?", "What changed?", "Where do you need help?"][i],
            onChange: (e: ChangeEvent<HTMLTextAreaElement>) => update(i, e.target.value) }))),
        button("No blockers", () => update(2, "None"), busy || !!values[2].trim())),
        error && h("p", { role: "alert" }, error),
        h("footer", null, button("Cancel", () => dialog.current?.close()),
          button(busy ? "Posting…" : "Post to " + channelName, post, busy || !checkout && incomplete, true))));
  }
  conversation?.registerMessage?.({
    id: "daily-card", title: "Daily standup", matches: message => !!sections(message), component: StandupCard,
  });
  conversation?.registerAccessory?.({
    id: "daily-form", title: "Post standup", placement: "composer",
    component: props => props.channelId && props.channelId === dailyChannel(props.session)?.id && !props.threadRootId
      ? h(StandupForm, { key: props.scope + props.channelId, session: props.session, dailyId: props.channelId }) : null,
  });

  type DailyRosterProps = {
    session: RelaySession;
    channel: HostChannel;
    scope: string;
    setChecked: Dispatch<SetStateAction<boolean>>;
  };
  function DailyRoster({ session, channel, scope, setChecked }: DailyRosterProps) {
    const profiles: ReadonlyMap<string, HostProfile> = React.useSyncExternalStore(session.profiles.subscribe, session.profiles.snapshot);
    const [history, setHistory] = useState<RosterHistory>(null);
    const dailyId = channel.id;
    const members = channel.members;
    useEffect(() => {
      if (members?.length) session.profiles.ensure(members)?.catch?.(() => {});
    }, [session, members]);
    useEffect(() => {
      let stopped = false, reading = false;
      async function refresh() {
        if (reading || stopped) return;
        reading = true;
        try {
          const events = await session.read([{ kinds: [9, 40002, 40003, 5], "#h": [dailyId],
            since: Math.floor(Date.now()/1000) - 27*3600, limit: 200 }], { fresh: true });
          if (!stopped) setHistory({ events, partial: events.length >= 200 });
        } catch {
          if (!stopped) setHistory({ unavailable: true });
        } finally { reading = false; }
      }
      refresh();
      const timer = setInterval(refresh, 60000);
      // Buzz calls an incoming listener with a batch (an array) of new messages.
      const unsubscribe = session.subscribeIncoming?.((messages) => {
        if (messages.some(message => message.channelId === dailyId)) refresh();
      });
      return () => { stopped = true; clearInterval(timer); unsubscribe?.(); };
    }, [session]);
    const now = new Date();
    const utcDay = (date: Date) => date.toISOString().slice(0,10);
    const day = (date: Date, timeZone?: string) => date.toLocaleDateString("en-CA", { timeZone });
    const clock = (date: Date, timeZone?: string) => date.toLocaleTimeString([], { timeZone, hour: "numeric", minute: "2-digit" });
    const roots = new Map<string, VisibleEvent>();
    const events = (history?.events ?? []).filter(e => eventTag(e, "h") === dailyId && e.created_at*1000 <= +now);
    for (const e of events) {
      if ([9,40002].includes(e.kind) && !e.tags.some(t => ["e","q","forward","auth","buzz:workflow","buzz:workflow-owner"].includes(t[0])))
        roots.set(e.id, e);
    }
    for (const e of events.sort((a,b) => a.created_at - b.created_at)) {
      if (![5,40003].includes(e.kind)) continue;
      for (const [,id] of eventTags(e, "e")) {
        const root = roots.get(id);
        if (!root || root.pubkey !== e.pubkey) continue;
        if (e.kind === 5) roots.delete(id);
        else roots.set(id, {...root, content:e.content});
      }
    }
    const [expanded, expand] = useState(false);
    const [filter, search] = useState("");
    const [panel, setPanel] = useState<PanelState>(null);
    const managed = channel.name === "team-daily" &&
      /^(?:https|wss):\/\/verticalint\.communities\.buzz\.xyz\/?(?::[a-f0-9]{64})?$/.test(scope);
    useEffect(() => {
      if (!managed) return;
      let active = true;
      async function load() {
        try {
          // parseJson reads a null answer as "null", as JSON.parse(String(...)) always has; the check below then refuses it.
          const data = parseJson(await ctx.host.runCommand("standup-roster"));
          if (!isObject(data) || data.channel !== dailyId || !Array.isArray(data.rows) ||
              data.date !== utcDay(new Date())) throw Error();
          // Untyped boundary: enrichlayer-standups' answer past these checks is trusted as its roster, as it always was.
          if (active) setPanel(data as RosterPanel);
        } catch { if (active) setPanel({error:true}); }
      }
      load();
      const timer = setInterval(load,60000);
      return () => { active=false; clearInterval(timer); };
    },[managed,scope,dailyId]);
    const people: readonly RosterPerson[] = managed ? panel?.rows ?? [] : (members ?? [])
      .filter(id => !profiles.get(id)?.isAgent)
      .map(id => ({id,keys:[id],name:profiles.get(id)?.name ?? id.slice(0,12)}));
    const rows = people.map(person => {
      const tz = person.tz || person.keys.map(k=>profiles.get(k)?.tz).find(Boolean);
      // panel?.: managed rows come only from a loaded panel.
      const today = managed ? panel?.date : day(now,tz);
      let first = fromSeconds(person.first), last = fromSeconds(person.last);
      let blocker = person.blocker || "", blockerTs = person.blockerTs || 0;
      for (const event of roots.values()) {
        if (!person.keys.includes(event.pubkey)) continue;
        const time = new Date(event.created_at*1000);
        if ((managed ? utcDay(time) : day(time,tz)) !== today) continue;
        if (event.content.trim() === CHECKED_OUT) {
          if (!managed && (!last || time > last)) last = time;
          continue;
        }
        if (!heading.test(event.content.trimStart().split("\n",1)[0])) continue;
        const parts = sections({channelId:dailyId,content:event.content},dailyId);
        if (!parts) continue;
        if (!managed && (!first || time < first)) first = time;
        const answer = parts.find(p=>isBlockersTitle(p.title))?.lines.join(" ").trim();
        if (answer && event.created_at >= blockerTs) {
          blockerTs = event.created_at;
          blocker = saysNoBlockers(answer) ? "" : answer.slice(0,400);
        }
      }
      return {...person,tz,today,first,last,blocker};
    }).sort((a,b)=>Number(!!b.blocker)-Number(!!a.blocker) || a.name.localeCompare(b.name));
    type RosterRow = (typeof rows)[number];
    const mine = rows.find(r=>listIncludes(r.keys, session.viewer));
    useEffect(()=>{ setChecked(!!mine?.first); },[!!mine?.first,setChecked]);
    const available = managed ? panel?.rows : members && history && !history.unavailable;
    const partial = managed ? panel?.partial : history?.partial || history?.unavailable;
    const blockers = rows.filter(r=>r.blocker);
    const filtered = rows.filter(r=>r.name.toLowerCase().includes(filter.trim().toLowerCase()));
    function stamp(r: RosterRow, time: RosterRow["first"]) {
      if (!time) return h("small",null,"Not seen");
      const local = (zone?: string) => (day(time,zone) !== day(now,zone) ? day(time,zone)+" " : "") + clock(time,zone);
      const viewer = local();
      return h("time",{dateTime:time.toISOString()},r.tz ? local(r.tz) : viewer+" for you",
        r.tz && local(r.tz)!==viewer && h("small",null,viewer+" for you"));
    }
    return h("section",{"data-el-linear":"",className:"el-roster","aria-label":"Team status"},
      !available ? h("strong",{role:"status"}, managed ? panel?.error ?
        "Control Panel requirements unavailable. Posting is still enabled." : "Loading Control Panel…" :
        history?.unavailable || !members ? "Roster unavailable" : "Loading posts…") :
      h(React.Fragment,null,
        h("div",{className:"el-summary"},
          h("strong",null,rows.filter(r=>r.first).length+" / "+rows.length+" checked in"),
          h("span",null,rows.filter(r=>r.last).length+" checked out"),
          h("span",null,blockers.length+" reported blockers"),
          disclosure(expanded,expand,expanded?"Hide team ▴":"View team ▾")),
        // panel?.: a managed roster is drawn only once its panel has loaded.
        h("small",null,managed ? "Control Panel · Required team · "+panel?.date+" UTC · Buzz + Slack" :
          "Channel members · Local day · Buzz only", partial && " · Partial coverage"),
        blockers.map(r=>h("div",{key:r.id,className:"el-alert"},h("strong",null,r.name+" · "),r.blocker)),
        expanded && h("div",null,
          h("input",{type:"search",placeholder:"Find a teammate","aria-label":"Find a teammate",value:filter,onChange:e=>search(e.target.value)}),
          partial && h("small",null,"Some posts may be unavailable or lack a verified identity. Not seen does not mean overdue."),
          h("div",{className:"el-columns"},h("span",null,"Name"),h("span",null,"Check-in"),h("span",null,"Check-out")),
          !filtered.length && h("small",null,rows.length?"No matching names":"No one required today"),
          filtered.map(r=>h("article",{key:r.id,"data-el-state":r.blocker?"blocked":r.last?"out":r.first?"in":"missing"},h("div",null,
            h("span",{className:"el-avatar","aria-hidden":true},r.name.split(/\s+/).slice(0,2).map(w=>w[0]?.toUpperCase()).join("")),
            h("strong",null,r.name,r===mine && " (you)"),
            h("small",null,r.tz?.replaceAll("_"," ") ?? "Zone unknown")),stamp(r,r.first),stamp(r,r.last))))));
  }

  function DailyWorkspace({ session, scope }: { session: RelaySession; scope: string }) {
    React.useSyncExternalStore(session.channels.subscribeList, session.channels.list);
    useEffect(() => { session.channels.ensureList?.(); }, [session]);
    const channel = dailyChannel(session);
    const dailyId = channel?.id;
    const [checked,setChecked] = useState(false);
    const [, refresh] = useState(0);
    const picker = h("label", {className:"el-channel-picker","data-el-linear":""}, "Standups channel",
      h("select", {value:dailyId || "", onChange:(e: ChangeEvent<HTMLSelectElement>) => {
        choices.set(session, e.target.value);
        if (scope) writeStored(storageKey(scope), e.target.value);
        refresh(n=>n+1);
        notify();
      }}, h("option",{value:"",disabled:true},"Choose a channel"),
      joined(session).map(c=>h("option",{key:c.id,value:c.id},c.name))));
    if (!channel) return picker;
    // channel.id below is dailyId, which TypeScript does not see as defined once channel is.
    return h("div", {style:{display:"flex",flexDirection:"column",height:"100%",minHeight:0}},
      picker,
      h(DailyRoster, {key:channel.id, session, channel, scope, setChecked}),
      h("div", {style:{flex:1,minHeight:0,display:"grid",gridTemplateRows:"minmax(0,1fr)",gridTemplateColumns:"minmax(0,1fr)"}},
        conversation.ui.Workspace && h(Status.Provider,{value:{id:channel.id,checked}},h(conversation.ui.Workspace, {key:channel.id,id:"el-standups-"+channel.id,scope,session,label:channel.name,target:{channelId:channel.id}}))));
  }
  function DailyPage() {
    const connection = React.useSyncExternalStore(ctx.relay.subscribe, ctx.relay.snapshot);
    // A ready snapshot without a scope (the community and viewer Buzz keeps data under) is not connected either.
    const { scope } = connection;
    return connection.status === "ready" && scope !== undefined ? h(DailyWorkspace, {key:scope, ...connection, scope})
      : h("p", { className: "el-standups-empty" }, "Connect to your Buzz community to view Standups.");
  }
  if (conversation?.ui && ctx.relay) ctx.pages.register({
    id:"daily", title:"Standups", layout:"workspace", component:DailyPage,
  });

  const claims = (message: ClaimedMessage) => !!conversation.registerMessage && !!sections(message);

  ctx.effect?.(() => {
    window[CLAIMS_KEY] = claims;
    notify();
    return () => {
      if (window[CLAIMS_KEY] === claims) delete window[CLAIMS_KEY];
      notify();
    };
  });
}

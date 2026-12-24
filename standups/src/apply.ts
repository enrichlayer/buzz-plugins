// Standups in Buzz: the standup card that draws a standup message, the composer's Check in / Check out / Today
// actions with the check-in dialog, the Standups page with the team's roster above the channel, and the Today panel
// beside the channel (today-panel.ts). One closure over ctx, as the plugin has always been: the views share the chosen
// channel, the integration event and the check-in status through it.
import type { ChangeEvent, Dispatch, KeyboardEvent, ReactNode, SetStateAction, SyntheticEvent } from "react";
import { deliver } from "./delivery";
import { createMentionField } from "./mention-field";
import { cardMentions, mentionsToText, textToMentions, type Mentionable } from "./mentions";
import BUZZ_COMPONENT_CSS from "./standard/buzz-components.css?raw";
import { createChoiceList } from "./standard/choice-list";
import { linearMessageReferences } from "./standard/linear-links";
import { linearIssueUrl, shortenLinks, teamKeysFrom } from "./short-links";
import { createOwnPosts, myStatusSummary, readLatestOwn } from "./own-posts";
import { createRemindersStore, registerStandupSettings, REMINDER_TICK_MS, reminderStages, type ReminderStage } from "./reminders";
import { registerStandupReviewPage } from "./review-page";
import { day, FALLBACK_NOTE, rosterHook, rosterNotice, rosterTime } from "./roster";
import type { RosterRow } from "./roster";
import { fields, formValues, heading, isBlockersTitle, saysNoBlockers, standupSections, standupText } from "./sections";
import type { ClaimedMessage } from "./standard/shared-slots";
import { CLAIMS_KEY, INTEGRATION_CHANGED, PREVIEW_KEY, TEAM_KEYS_KEY } from "./standard/shared-slots";
import { readStored, writeStored } from "./standard/storage";
import { CSS, FROM_LINEAR_CSS, LINK_MARK_CSS, REMINDERS_AND_STATUS_CSS, STANDUPS_NATIVE_CSS, TODAY_PANEL_CSS, styles } from "./styles";
import { openToday, peoplePath, registerTodayPanel } from "./today-panel";
import { registerStandupSidebar } from "./sidebar";
import type { CheckInStatus, HostChannel, HostContext, RelaySession } from "./types";
import { listIncludes } from "./types";

/** Defined by plugin.js's generated version block (VERSIONING.md), which the build puts above this code. */
declare function announceVersion(): void;

export function apply(ctx: HostContext) {
  announceVersion();
  const React = ctx.react;
  const {createElement:h,useEffect,useState,useRef} = React;
  const ChoiceList = createChoiceList(ctx);
  const conversation = ctx.conversation;
  const sheet = document.createElement("style");
  sheet.textContent = FROM_LINEAR_CSS + CSS + BUZZ_COMPONENT_CSS + STANDUPS_NATIVE_CSS + TODAY_PANEL_CSS + REMINDERS_AND_STATUS_CSS + LINK_MARK_CSS;
  document.head.appendChild(sheet);
  ctx.effect?.(() => () => sheet.remove());
  const ownPosts = createOwnPosts();
  const reminders = createRemindersStore();
  const useRoster = rosterHook(ctx, ownPosts);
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

  /** Draws Linear's issue preview, or nothing if it throws: a failing preview never takes the card down. */
  class PreviewBoundary extends React.Component<{ children?: ReactNode }, { failed: boolean }> {
    state = { failed: false };
    static getDerivedStateFromError() { return { failed: true }; }
    render() { return this.state.failed ? null : this.props.children; }
  }

  function StandupCard({ message, open }: { message: ClaimedMessage; open?: ((target: string) => boolean) | undefined }) {
    const [expanded, toggle] = useState(false);
    // Linear's issue preview, from its window slot when the Linear plugin fills it: only a component is drawn, and
    // always inside PreviewBoundary, so a preview that fails leaves the key link Standups draws on its own.
    const slot = React.useSyncExternalStore(subscribe, () => window[PREVIEW_KEY]);
    const IssuePreview = typeof slot === "function" ? slot : undefined;
    // Linear's workspace and team keys, from its other slot: with them an issue key typed in the card's text is a link
    // to its issue (short-links.ts). Read as untrusted; without them, or with anything unexpected there, keys stay text.
    const teamSlot: unknown = React.useSyncExternalStore(subscribe, () => window[TEAM_KEYS_KEY]);
    const teams = React.useMemo(() => teamKeysFrom(teamSlot), [teamSlot]);
    const parts = sections(message);
    if (!parts) return message.content;
    // A link written <url> (Buzz's own "no preview", what removing a link's preview writes) is no reference.
    const refs = linearMessageReferences(message.content);
    const linked = new Set(refs.filter(r => r.workspace).map(r => r.id));
    const issues = refs.filter(r => r.workspace || (IssuePreview && !linked.has(r.id)));
    const title = "Linear issues";
    return h("div", { className: "el-daily", "data-el-standups": "", "data-el-plugin": "standups" }, h("article", { "aria-label": "Standup" },
      h("section", null, parts.map(({ title, lines }, i) => {
        // Linear issue, Intercom conversation, GitLab and GitHub links read as their short names (short-links.ts), after their
        // site's mark (LINK_MARK_CSS); with Linear's team keys, typed issue keys are links too.
        // A mention is a link to a message for that person, since the card's Markdown draws no mention (mentions.ts).
        const content = shortenLinks(cardMentions(lines.join("\n").trim().replace(/^• +/gm,"- ")), teams && { ...teams, skip: linked });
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
          const url = workspace && linearIssueUrl(workspace, id);
          return h("div", { key: workspace + "/" + id, className: "el-ticket" },
            IssuePreview && h(PreviewBoundary, null, h(IssuePreview, { id, workspaces: [workspace ?? null], open })),
            url ? h("a", { href: url, "data-el-standups-issue": "", target: "_blank", rel: "noopener noreferrer",
              onClick: e => { if (!e.metaKey && !e.ctrlKey && open?.(url)) e.preventDefault(); } }, id)
              : null);
        })))));
  }

  const MentionField = createMentionField(React);
  // Who can be mentioned on a host without profiles: no one.
  const NO_PEOPLE: ReadonlyMap<string, { name?: string; isAgent?: boolean }> = new Map();

  const plainButton = (label: string, onClick: () => void, disabled = false, primary = false) =>
    h("button", { type: "button", style: styles.button, className: primary ? "el-primary" : "", disabled, onClick }, label);

  function useCheckInDialog({ session, scope, dailyId }: { session: RelaySession; scope: string; dailyId: string }) {
    const ownKey = ownPosts.key(scope, dailyId);
    const channelName = dailyChannel(session)?.name;
    const dialog = useRef<HTMLDialogElement>(null);
    // The wait for the relay's answer to a post, stopped if the form goes away first.
    const waiting = useRef<AbortController | null>(null);
    useEffect(() => () => waiting.current?.abort(), []);
    const [values, set] = useState(["", "", ""]);
    const [busy, pending] = useState(false);
    const [error, fail] = useState("");
    // Whether the person has typed since the dialog opened, and which opening a relay read answers.
    const touched = useRef(false);
    const opening = useRef(0);
    // Today's check-in (or check-out) the dialog opened with: posting edits that message instead of posting another.
    const editing = useRef<{ id: string; at: Date } | undefined>(undefined);
    // The people mentioned in the answers, picked in a field or read from the post being edited (mentions.ts).
    const picked = useRef<Mentionable[]>([]);
    const remember = (person: Mentionable) => {
      if (!picked.current.some(p => p.pubkey === person.pubkey && p.name === person.name)) picked.current = [...picked.current, person];
    };
    /** A posted check-in's answers for the fields, each mention read as "@Name". */
    const fromPost = (content: string) => formValues(content).map(value => {
      const read = mentionsToText(value);
      read.people.forEach(remember);
      return read.text;
    });
    // Who can be mentioned: the daily channel's people with a name, not agents and not the person writing.
    // A host without profiles (none in Buzz, some in tests) offers no one.
    const directory = session.profiles;
    // Read on each render and redrawn when a profile arrives: a snapshot that is a new map on every read must not
    // loop, as it would through useSyncExternalStore.
    const [, profileArrived] = useState(0);
    useEffect(() => directory?.subscribe?.(() => profileArrived(n => n + 1)), [directory]);
    const profiles = directory?.snapshot?.() ?? NO_PEOPLE;
    const members = dailyChannel(session)?.members;
    useEffect(() => { if (members?.length) directory?.ensure?.(members)?.catch?.(() => {}); }, [directory, members]);
    const people: Mentionable[] = (members ?? []).flatMap(pubkey => {
      const profile = profiles.get(pubkey);
      const name = profile?.name?.trim();
      return name && !profile?.isAgent && pubkey !== session.viewer ? [{ pubkey, name }] : [];
    }).sort((a, b) => a.name.localeCompare(b.name));
    function update(index: number, value: string) {
      touched.current = true;
      set(old => old.map((v, i) => i === index ? value : v));
      fail("");
    }
    const [checkout, mode] = useState(false);
    // Today and Blockers are required to check in and to check out.
    const incomplete = !values[0].trim() || !values[2].trim();
    async function post() {
      if (busy || incomplete) return;
      if (values.some(value => value.trim().split("\n").some(line => heading.test(line)))) {
        fail("Remove repeated section headings from your answers.");
        return;
      }
      pending(true);
      try {
        if (dailyChannel(session)?.id !== dailyId) throw new Error("Channel changed");
        waiting.current = new AbortController();
        let sent: unknown;
        // Each "@Name" of someone picked or in the channel becomes Buzz's mention; a new post notifies them (an edit
        // takes no mentions).
        const mentions = new Set<string>();
        const linked = values.map(value => {
          const written = textToMentions(value, [...picked.current, ...people]);
          written.mentions.forEach(key => mentions.add(key));
          return written.content;
        });
        const content = standupText(linked, checkout);
        const target = editing.current;
        // An edit keeps the message's id and time, so the roster's check-in time stays the first post's.
        await deliver(session.outbox, () => sent = target ? session.messages.edit(target.id, content, target.id)
          : session.messages.send(dailyId, content, [...mentions]), waiting.current.signal);
        // Delivered: the composer, the Today panel and the page show it now, not at the roster's next read.
        ownPosts.record(ownKey, checkout ? "checkOut" : "checkIn",
          target ? { ...target, content } : { at: new Date(), id: typeof sent === "string" ? sent : "", content });
        dialog.current?.close();
        fail("");
      } catch {
        fail("Couldn’t confirm delivery. Check the channel before retrying.");
      } finally { pending(false); }
    }
    const button = (label: string, onClick: () => void, disabled = busy, primary = false) =>
      plainButton(label, onClick, disabled, primary);
    // dialog.current?: the dialog is drawn with the buttons that call these, so it is always there.
    // The dialog opens with the person's latest check-in (or check-out) today, so an update edits what they posted:
    // at once from what this device delivered, then from a fresh read of the channel unless they have started typing.
    function show(out: boolean) {
      const now = new Date();
      // A check-out to edit is one that closes today's check-in: after midnight, before checking in, a check-out
      // is a new post that closes yesterday's (pairing.ts).
      const own = out ? ownPosts.pairedCheckOut(ownKey, now) : ownPosts.get(ownKey).checkIn;
      const delivered = own?.content && day(own.at) === day(now) ? own : undefined;
      mode(out); fail("");
      picked.current = [];
      set(delivered?.content ? fromPost(delivered.content) : ["", "", ""]);
      editing.current = delivered?.id ? { id: delivered.id, at: delivered.at } : undefined;
      touched.current = false;
      const opened = ++opening.current;
      dialog.current?.showModal();
      const viewer = session.viewer;
      if (!viewer) return;
      readLatestOwn(session, viewer, dailyId, now, out).then(latest => {
        if (!latest || opened !== opening.current) return;
        // A read that has not caught up with what this device just delivered keeps the delivered post.
        if (delivered && latest.created_at * 1000 < +delivered.at - 60000) return;
        // The post to edit follows the relay even once they have started typing; their text stays.
        editing.current = { id: latest.id, at: new Date(latest.created_at * 1000) };
        if (!touched.current) set(fromPost(latest.content));
      }, () => {});
    }
    const dialogEl = h("dialog", { ref: dialog, className: "el-checkin", "aria-label": checkout ? "Check out" : "Daily standup",
      onCancel: (e: SyntheticEvent<HTMLDialogElement>) => { if (busy) e.preventDefault(); },
      onKeyDown: (e: KeyboardEvent<HTMLDialogElement>) => e.stopPropagation() },
      h("small", null, "# " + channelName), h("h2", null, checkout ? "Check out" : "Daily standup"),
      h("small", null, "Write in your own words. Issue links are optional. Type @ to mention someone."),
      fields.map((title, i) => h("label", { key: title }, title, i === 1 && " (optional)",
        h(MentionField, { rows: i ? 3 : 6, value: values[i], required: i !== 1, disabled: busy, people, onPick: remember,
          placeholder: [checkout ? "What did you do today?" : "What are you working on today?", "What changed?",
            "Where do you need help?"][i],
          onChange: (value: string) => update(i, value) }))),
      button("No blockers", () => update(2, "None"), busy || !!values[2].trim()),
      error && h("p", { role: "alert" }, error),
      h("footer", null, button("Cancel", () => dialog.current?.close()),
        button(busy ? "Posting…" : "Post to " + channelName, post, busy || incomplete, true)));
    return { show, busy, dialogEl };
  }

  const Status = React.createContext<CheckInStatus | null>(null);
  function StandupForm({ session, scope, dailyId }: { session: RelaySession; scope: string; dailyId: string }) {
    const status = React.useContext(Status);
    // Checked in today: the page's roster, or this person's own delivered check-in or the roster's word (own-posts.ts).
    const ownKey = ownPosts.key(scope, dailyId);
    React.useSyncExternalStore(ownPosts.subscribe, ownPosts.version);
    React.useSyncExternalStore(reminders.subscribe, reminders.version);
    const [, tickClock] = useState(0);
    useEffect(() => {
      const timer = setInterval(() => tickClock((n) => n + 1), REMINDER_TICK_MS);
      return () => clearInterval(timer);
    }, []);
    const now = new Date();
    const viewerStatus = ownPosts.statusToday(ownKey, now);
    const checked = (status?.id === dailyId && status.checked) || viewerStatus.state !== "none";
    const checkedOut = viewerStatus.state === "out";
    const effectiveStatus = checked && viewerStatus.state === "none" ? { state: "in" as const } : viewerStatus;
    const stages = reminderStages(reminders.get(), { checkedIn: checked, checkedOut }, now);
    const myStatus = myStatusSummary(effectiveStatus, stages);
    const { show, busy, dialogEl } = useCheckInDialog({ session, scope, dailyId });
    const action = (label: string, hint: string, path: string, fn: () => void, primary?: boolean, stage: ReminderStage = "none") => h("button", {
      type:"button",style:styles.button,
      className:"el-action"+(primary?" el-primary":"")+(stage!=="none"?" el-standups-due-"+stage:""),
      "data-el-due":stage!=="none"?stage:undefined,
      disabled:busy,onClick:fn,title:hint,
    },h("svg",{viewBox:"0 0 24 24",fill:"none",stroke:"currentColor",strokeWidth:1.8,
      strokeLinecap:"round",strokeLinejoin:"round","aria-hidden":true},h("path",{d:path})),
      h("span",null,h("strong",null,label),h("small",null,hint)));
    const statusClass = "el-my-status" + (myStatus.tone === "orange" || myStatus.tone === "red" ? " el-standups-due-" + myStatus.tone : "");
    return h("div", { "data-el-standups": "", "data-el-plugin": "standups", className:"el-daily-tools" },
      h("div", { className: statusClass, role: "status", "data-el-tone": myStatus.tone },
        h("span", { className: "el-my-status-dot", "aria-hidden": true }),
        h("span", null, myStatus.fullLabel)),
      action(checked?"Update standup":"Check in","Share your plan and blockers",
        "M4 20l1-5L17 3l4 4L9 19z M14 6l4 4",()=>show(false),!checked,stages.checkIn),
      action("Check out","Mark your day complete",
        "M2 19h20 M6 16a6 6 0 0112 0 M12 2v5 M9 5l3 3 3-3 M3 10l2 2 M21 10l-2 2",()=>show(true),checked && !checkedOut,stages.checkOut),
      !status && conversation.ui?.Workspace && ctx.navigation && action("Today","See who has checked in",peoplePath,
        () => openToday(ctx, dailyId)),
      dialogEl);
  }
  conversation?.registerMessage?.({
    id: "daily-card", title: "Daily standup", matches: message => !!sections(message), component: StandupCard,
  });
  conversation?.registerAccessory?.({
    id: "daily-form", title: "Post standup", placement: "composer",
    component: props => props.channelId && props.channelId === dailyChannel(props.session)?.id && !props.threadRootId
      ? h(StandupForm, { key: props.scope + props.channelId, session: props.session, scope: props.scope, dailyId: props.channelId }) : null,
  });

  type DailyRosterProps = {
    session: RelaySession;
    channel: HostChannel;
    scope: string;
    setChecked: Dispatch<SetStateAction<boolean>>;
  };
  function DailyRoster({ session, channel, scope, setChecked }: DailyRosterProps) {
    const roster = useRoster(session, channel, scope);
    const { now, rows, mine, managed, fallback, panel, available, partial } = roster;
    // The composer's word is for this device's day, the day its reminders run on, not the roster's (UTC) day.
    const checkedHere = !!mine?.first && day(mine.first) === day(now);
    useEffect(()=>{ setChecked(checkedHere); },[checkedHere,setChecked]);
    const [expanded, expand] = useState(false);
    const [filter, search] = useState("");
    const blockers = rows.filter(r=>r.blocker);
    const filtered = rows.filter(r=>r.name.toLowerCase().includes(filter.trim().toLowerCase()));
    function stamp(r: RosterRow, time: RosterRow["first"]) {
      if (!time) return h("small",null,"Not seen");
      const local = (zone?: string) => rosterTime(time, now, zone);
      const viewer = local();
      return h("time",{dateTime:time.toISOString()},r.tz ? local(r.tz) : viewer+" for you",
        r.tz && local(r.tz)!==viewer && h("small",null,viewer+" for you"));
    }
    return h("section",{"data-el-standups":"","data-el-plugin":"standups",className:"el-roster","aria-label":"Team status"},
      !available ? h("strong",{role:"status"}, rosterNotice(roster)) :
      h(React.Fragment,null,
        h("div",{className:"el-summary"},
          h("strong",null,rows.filter(r=>r.first).length+" / "+rows.length+" checked in"),
          h("span",null,rows.filter(r=>r.last).length+" checked out"),
          h("span",null,blockers.length+" reported blockers"),
          disclosure(expanded,expand,expanded?"Hide team ▴":"View team ▾")),
        // panel?.: a managed roster is drawn only once its panel has loaded.
        h("small",null,managed ? "Control Panel · Required team · "+panel?.date+" UTC · Buzz + Slack" :
          fallback ? FALLBACK_NOTE : "Channel members · Local day · Buzz only", partial && " · Partial coverage"),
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
    const picker = h("label", {className:"el-channel-picker","data-el-standups":"","data-el-plugin":"standups"}, "Standups channel",
      h(ChoiceList, {label:"Standups channel", captioned:true, value:dailyId || "", onValueChange:(next) => {
        choices.set(session, next);
        if (scope) writeStored(storageKey(scope), next);
        refresh(n=>n+1);
        notify();
      }, options:[{value:"",label:"Choose a channel",disabled:true}, ...joined(session).map(c=>({value:c.id,label:c.name}))]}));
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
  registerStandupReviewPage({ ctx, dailyChannel, subscribe, ownPosts, StandupCard });
  registerTodayPanel({ ctx, dailyChannel, subscribe, useRoster, StandupCard });
  registerStandupSidebar({ ctx, dailyChannel, subscribe, ownPosts, reminders, useCheckInDialog, plainButton });
  registerStandupSettings({ ctx, reminders });

  // The claim Linear reads (whether Standups draws a message): never throws into Linear, a failure answers false.
  const claims = (message: ClaimedMessage) => {
    try {
      return !!conversation.registerMessage && !!sections(message);
    } catch {
      return false;
    }
  };

  ctx.effect?.(() => {
    window[CLAIMS_KEY] = claims;
    notify();
    return () => {
      if (window[CLAIMS_KEY] === claims) delete window[CLAIMS_KEY];
      notify();
    };
  });
}

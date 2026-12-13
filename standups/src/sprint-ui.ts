// Team sprints in Standups (sprints.ts): the composer's Sprint action in the standups channel, which posts this week's
// sprint to the team's private channel (or edits it), the Sprint section of the Today panel and the Standups page, and
// the admins' Settings on the Standups page. Everyone not on a sprint team, and not an admin, sees none of it: each
// part draws nothing for them. The posting dialog is the check-in's (apply.ts, usePostDialog).
import type { ChangeEvent, ReactElement, ReactNode } from "react";
import { deliver } from "./delivery";
import { messageText } from "./standard/errors";
import type { PluginUi } from "./standard/host";
import { fieldOf } from "./standard/json";
import type { SprintTeam } from "./sprints";
import {
  describeFormat, GROWTH_SECTIONS, isSprintAdmin, sectionProblem, SPRINT_PREFIX, sprintPosts, sprintSince, sprintTeams,
  sprintText, sprintValues, sprintWeek, teamSlug, weekBefore, weekLabel,
} from "./sprints";
import { memberPeople } from "./team-daily";
import type { HostChannel, HostContext, HostProfile, RelaySession, VisibleEvent } from "./types";

/** A message the posting dialog delivered: when, its id, and its text. */
export type PostedMessage = Readonly<{ at: Date; id: string; content: string }>;
/** A message the posting dialog edits: its id and when it was first posted. */
export type PostTarget = Readonly<{ id: string; at: Date }>;
/** One answer of the posting dialog: its title, whether it may stay empty, its height and its placeholder. */
export type DialogField = Readonly<{ title: string; optional?: boolean; rows: number; placeholder: string }>;
/** The posting dialog (apply.ts, usePostDialog), shared by the check-in and the sprint. */
export type PostDialog = Readonly<{
  values: readonly string[];
  busy: boolean;
  fail: (error: string) => void;
  update: (index: number, value: string) => void;
  /** Opens with these answers, editing target when there is one; returns the opening, for follow. */
  open: (initial: readonly string[], target: PostTarget | undefined) => number;
  /** Whether opened is still the dialog's latest opening; if so, a fresh read's message to edit (and its answers, until typed). */
  follow: (opened: number, target?: PostTarget, initial?: readonly string[]) => boolean;
  send: (channelId: string, content: string, still: () => boolean, delivered: (posted: PostedMessage) => void) => Promise<void>;
  view: (parts: Readonly<{
    label: string; channelName: string | undefined; heading: string; note: string; reference?: ReactNode;
    fields: readonly DialogField[]; extra?: ReactNode; postLabel: string; canPost: boolean; post: () => void;
  }>) => ReactElement;
}>;

type SprintParts = Readonly<{
  ctx: HostContext;
  /** The channels the viewer has joined in a session (apply.ts). */
  joined: (session: RelaySession) => HostChannel[];
  usePostDialog: (session: RelaySession, size: number) => PostDialog;
  /** One composer action (apply.ts): label, hint, icon path, click, disabled. */
  actionButton: (label: string, hint: string, path: string, onClick: () => void, disabled: boolean) => ReactElement;
}>;

/** Whether a value from ctx.reflect.get("ui") has the controls Settings uses: their props are Buzz's, unchecked. */
const isPluginUi = (value: unknown): value is PluginUi =>
  ["Button", "Input", "Field", "Dialog"].every((name) => typeof fieldOf(value, name) === "function");
/** The Sprint action's icon: a flag. */
const SPRINT_PATH = "M4 21V4 M4 4h12l-2 4 2 4H4";
/** A sprint post's text below its week line, as the Sprint section and the dialog's last week show it. */
const sprintBody = (content: string) => content.split("\n").slice(1).join("\n").trim();
/** The read of a team channel: none yet, its events and when they were read, or a failure. */
type SprintRead = Readonly<{ events: readonly VisibleEvent[]; at: number }> | Readonly<{ unavailable: true }> | null;

export function registerSprints({ ctx, joined, usePostDialog, actionButton }: SprintParts) {
  const React = ctx.react;
  const { createElement: h, useEffect, useState } = React;
  const Markdown = ctx.conversation?.ui?.Markdown;
  const markdown = (content: string) => Markdown ? h(Markdown, { content }) : h("div", { style: { whiteSpace: "pre-wrap" } }, content);

  // The sprints this device delivered (channel, then week): the dialog edits one at once, and the Sprint section shows
  // it until a read after its delivery has it.
  type Delivered = PostedMessage & Readonly<{ sentAt: number }>;
  const delivered = new Map<string, Map<string, Delivered>>();
  const listeners = new Set<() => void>();
  let version = 0;
  const onDelivered = (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener); }; };
  function record(channelId: string, week: string, posted: PostedMessage) {
    const weeks = delivered.get(channelId) ?? new Map<string, Delivered>();
    weeks.set(week, { ...posted, sentAt: Date.now() });
    delivered.set(channelId, weeks);
    version++;
    for (const listener of [...listeners]) listener();
  }

  const teamsOf = (session: RelaySession) => sprintTeams(joined(session));
  const readSprints = (session: RelaySession, channelId: string, now: Date) =>
    session.read([{ kinds: [9, 40002, 40003, 5], "#h": [channelId], since: sprintSince(now), limit: 500 }], { fresh: true });

  /** The dialog that posts this week's sprint to a team's channel, or edits the one the viewer already posted. */
  function useSprintDialog(session: RelaySession, team: SprintTeam) {
    const { sections } = team.format;
    const channelId = team.channel.id;
    const form = usePostDialog(session, sections.length);
    const [week, setWeek] = useState(() => sprintWeek(new Date()));
    const [lastWeek, setLastWeek] = useState<string | undefined>(undefined);
    const [updating, setUpdating] = useState(false);
    const blank = sections.map(() => "");
    function show() {
      const now = new Date();
      const thisWeek = sprintWeek(now), previous = weekBefore(thisWeek);
      const own = delivered.get(channelId);
      const current = own?.get(thisWeek);
      setWeek(thisWeek);
      setLastWeek(own?.get(previous)?.content);
      setUpdating(!!current);
      const opened = form.open(current ? sprintValues(current.content, sections) : blank, current?.id ? current : undefined);
      const viewer = session.viewer;
      if (!viewer) return;
      readSprints(session, channelId, now).then((events) => {
        const mine = sprintPosts(events, channelId, now).get(viewer);
        const found = mine?.get(thisWeek), before = mine?.get(previous);
        if (!form.follow(opened)) return;
        if (before && !own?.get(previous)) setLastWeek(before.content);
        if (!found) return;
        setUpdating(true);
        form.follow(opened, { id: found.id, at: new Date(found.created_at * 1000) }, sprintValues(found.content, sections));
      }, () => {});
    }
    const incomplete = !form.values[0]?.trim();
    function post() {
      if (form.busy || incomplete) return;
      const titles = new Set(sections.map((s) => "**" + s.toLowerCase() + "**"));
      if (form.values.some((value) => value.split("\n").some((line) => titles.has(line.trim().toLowerCase())))) {
        form.fail("Remove repeated section headings from your answers.");
        return;
      }
      return form.send(channelId, sprintText(week, sections, form.values),
        () => teamsOf(session).some((t) => t.channel.id === channelId), (posted) => record(channelId, week, posted));
    }
    const dialogEl = form.view({
      label: "Sprint", channelName: team.channel.name, heading: (updating ? "Update sprint · " : "Sprint · ") + team.name,
      note: "Your " + weekLabel(week) + ", Monday to Sunday. Only the team and the admins see #" + team.channel.name + ".",
      reference: lastWeek && h("section", { className: "el-sprint-reference", "aria-label": "Last week's sprint" },
        h("strong", { className: "el-caption" }, "Last week"), markdown(sprintBody(lastWeek))),
      fields: sections.map((title, i) => ({ title, optional: i > 0, rows: i ? 2 : 3,
        placeholder: i ? "" : "What will you finish this week?" })),
      postLabel: "Post to " + team.channel.name, canPost: !incomplete, post,
    });
    return { show, busy: form.busy, dialogEl };
  }

  function SprintAction({ session, team, label }: { session: RelaySession; team: SprintTeam; label: string }) {
    const { show, busy, dialogEl } = useSprintDialog(session, team);
    return h(React.Fragment, null,
      actionButton(label, "This week's sprint in #" + team.channel.name, SPRINT_PATH, show, busy), dialogEl);
  }

  /** The composer's Sprint action, one for each sprint team the viewer is on; nothing for anyone on none. */
  function SprintActions({ session }: { session: RelaySession }) {
    React.useSyncExternalStore(session.channels.subscribeList, session.channels.list);
    const teams = teamsOf(session);
    return teams.length ? h(React.Fragment, null, teams.map((team) => h(SprintAction, { key: team.channel.id, session, team,
      label: teams.length > 1 ? "Sprint · " + team.name : "Sprint" }))) : null;
  }

  /** A team channel's sprint posts, read since last week and every minute, again when a message arrives there or the
   * viewer posts one. */
  function useSprintRead(session: RelaySession, channelId: string): SprintRead {
    const [read, setRead] = useState<SprintRead>(null);
    React.useSyncExternalStore(onDelivered, () => version);
    useEffect(() => {
      let stopped = false, reading = false;
      async function refresh() {
        if (reading || stopped) return;
        reading = true;
        const at = Date.now();
        try {
          const events = await readSprints(session, channelId, new Date());
          if (!stopped) setRead({ events, at });
        } catch {
          if (!stopped) setRead({ unavailable: true });
        } finally { reading = false; }
      }
      refresh();
      const timer = setInterval(refresh, 60000);
      const unsubscribe = session.subscribeIncoming?.((messages) => {
        if (messages.some((message) => message.channelId === channelId)) refresh();
      });
      const stopListening = onDelivered(refresh);
      return () => { stopped = true; clearInterval(timer); unsubscribe?.(); stopListening(); };
    }, [session, channelId]);
    return read;
  }

  /** One team's members and their sprint this week (or "not posted yet"). */
  function SprintTeamView({ session, team }: { session: RelaySession; team: SprintTeam }) {
    const profiles: ReadonlyMap<string, HostProfile> = React.useSyncExternalStore(session.profiles.subscribe, session.profiles.snapshot);
    const members = team.channel.members;
    useEffect(() => {
      if (members?.length) session.profiles.ensure(members)?.catch?.(() => {});
    }, [session, members]);
    const read = useSprintRead(session, team.channel.id);
    const now = new Date();
    const week = sprintWeek(now);
    const title = h("h3", null, team.name + " · " + weekLabel(week));
    if (!read || "unavailable" in read)
      return h("div", { className: "el-sprint-team" }, title,
        h("p", { className: "el-sprint-status" }, read ? "Sprints unavailable" : "Loading sprints…"));
    const posts = sprintPosts(read.events, team.channel.id, now);
    const own = delivered.get(team.channel.id)?.get(week);
    const people = memberPeople(members ?? [], profiles, false).map((person) => {
      let content = person.keys.map((key) => posts.get(key)?.get(week)).find(Boolean)?.content;
      // This device's own post counts until a read made after it was sent has it.
      if (own && session.viewer && person.keys.includes(session.viewer) && own.sentAt >= read.at) content = own.content;
      return { ...person, content };
    }).sort((a, b) => Number(!a.content) - Number(!b.content) || a.name.localeCompare(b.name));
    return h("div", { className: "el-sprint-team" }, title,
      h("ul", null, people.map((person) => h("li", { key: person.id },
        h("strong", null, person.name),
        person.content ? markdown(sprintBody(person.content)) : h("span", { className: "el-sprint-status" }, "not posted yet")))));
  }

  /** The Sprint section of the Today panel and the Standups page: each sprint team the viewer is in (an admin in
   * each), or nothing for anyone in none. */
  function SprintSection({ session, page }: { session: RelaySession; page?: boolean }) {
    React.useSyncExternalStore(session.channels.subscribeList, session.channels.list);
    const teams = teamsOf(session);
    if (!teams.length) return null;
    return h("section", { className: "el-sprints" + (page ? " el-roster" : ""), "data-el-standups": "", "data-el-plugin": "standups",
      "aria-label": "Sprint" },
      h("h2", null, "Sprint"),
      teams.map((team) => h(SprintTeamView, { key: team.channel.id, session, team })));
  }

  const hostUi = (): PluginUi | null => {
    try { const ui: unknown = ctx.reflect?.get?.("ui"); return isPluginUi(ui) ? ui : null; } catch { return null; }
  };

  /** Settings' contents: who is on which team, each team, and a new team. */
  function SettingsBody({ session, daily, ui }: { session: RelaySession; daily: HostChannel; ui: PluginUi }) {
    const profiles: ReadonlyMap<string, HostProfile> = React.useSyncExternalStore(session.profiles.subscribe, session.profiles.snapshot);
    const [name, setName] = useState("");
    const [sectionText, setSections] = useState(GROWTH_SECTIONS.join("\n"));
    const [busy, setBusy] = useState(false);
    const [problem, setProblem] = useState("");
    const [done, setDone] = useState("");
    const teams = teamsOf(session);
    const people = memberPeople(daily.members ?? [], profiles, false);
    const namesOf = (keys: readonly string[]) => memberPeople(keys, profiles, false).map((p) => p.name).join(", ");
    const slug = teamSlug(name);
    const channelName = SPRINT_PREFIX + slug;
    const sections = sectionText.split("\n").map((s) => s.trim()).filter(Boolean);
    const taken = session.channels.list().channels.some((c) => c.name === channelName);
    const invalid = !slug ? "Name the team." : taken ? "#" + channelName + " already exists." : sectionProblem(sections);
    async function create() {
      if (busy || invalid) return;
      const writes = session.channelWrites;
      if (!writes?.available) { setProblem("This Buzz cannot create channels from a plugin."); return; }
      setBusy(true); setProblem(""); setDone("");
      try {
        await deliver(session.outbox, () => writes.createChannel(crypto.randomUUID(), channelName, "private",
          describeFormat({ cadence: "weekly", sections })));
        setDone("Created #" + channelName + ". You are its only member: add the other admins and the team from its member list in Buzz.");
        setName("");
      } catch (error) {
        setProblem("Couldn’t create #" + channelName + ": " + (messageText(error) || "the relay did not confirm it."));
      } finally { setBusy(false); }
    }
    return h("div", { className: "el-sprint-settings", "data-el-standups": "", "data-el-plugin": "standups" },
      h("section", { "aria-label": "People" }, h("h3", null, "People in #" + daily.name),
        h("ul", null, people.map((person) => {
          const on = teams.filter((t) => person.keys.some((key) => t.channel.members?.includes(key))).map((t) => t.name);
          return h("li", { key: person.id }, h("span", null, person.name), h("span", null, on.join(", ") || "None"));
        }))),
      h("section", { "aria-label": "Sprint teams" }, h("h3", null, "Sprint teams"),
        teams.length ? teams.map((team) => h("div", { key: team.channel.id, className: "el-sprint-team" },
          h("strong", null, "#" + team.channel.name), " · Weekly, Monday to Sunday · " + team.format.sections.join(", "),
          h("p", null, "Members: " + (namesOf(team.channel.members ?? []) || "none"))))
          : h("p", { className: "el-sprint-status" }, "No sprint teams yet."),
        h("p", { className: "el-sprint-status" },
          "A sprint channel's members are its team. Add or remove people from the channel's member list in Buzz: " +
          "Buzz does not let a plugin change who is in a private channel.")),
      h("section", { "aria-label": "New sprint team" }, h("h3", null, "New sprint team"),
        h(ui.Field, { label: "Team name", description: slug ? "Creates the private channel #" + channelName + "." : undefined },
          h(ui.Input, { value: name, placeholder: "Growth", disabled: busy, onValueChange: (value) => { setName(value); setDone(""); } })),
        h(ui.Field, { label: "Cadence" }, h("span", null, "Weekly, Monday to Sunday")),
        h(ui.Field, { label: "Sections", description: "One per line, in order." },
          h("textarea", { rows: 3, value: sectionText, disabled: busy, "aria-label": "Sections",
            onChange: (e: ChangeEvent<HTMLTextAreaElement>) => setSections(e.target.value) })),
        name && invalid && h("p", { className: "el-sprint-status" }, invalid),
        problem && h("p", { role: "alert" }, problem),
        done && h("p", { role: "status" }, done),
        h(ui.Button, { variant: "prominent", disabled: busy || !!invalid, onClick: create },
          busy ? "Creating…" : slug ? "Create #" + channelName : "Create team")));
  }

  /** The Standups page's Settings, for the three admins only (by key): nothing for anyone else. */
  function SprintSettings({ session, daily }: { session: RelaySession; daily: HostChannel }) {
    const [open, setOpen] = useState(false);
    const ui = hostUi();
    if (!isSprintAdmin(session.viewer) || !ui) return null;
    return h("div", { className: "el-sprint-admin", "data-el-standups": "", "data-el-plugin": "standups" },
      h(ui.Button, { size: "sm", variant: "subtle", onClick: () => setOpen(true) }, "Settings"),
      h(ui.Dialog, { open, onOpenChange: setOpen, title: "Sprint teams",
        description: "Teams that run their own sprint post it in their private channel. Everyone else is on no team.",
        actions: h(ui.Button, { variant: "prominent", onClick: () => setOpen(false) }, "Done") },
      open && h(SettingsBody, { session, daily, ui })));
  }

  return { SprintActions, SprintSection, SprintSettings };
}
export type Sprints = ReturnType<typeof registerSprints>;

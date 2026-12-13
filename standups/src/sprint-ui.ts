// Sprint tracks in Standups (sprints.ts): the composer's Sprint action in the standups channel, which posts this
// period's sprint to the track's private channel (or edits it), the Sprint section of the Today panel and the Standups
// page, and the admins' Settings on the Standups page (each track's format, its people, and new tracks). Everyone in
// no sprint channel, and not an admin, sees none of it: each part draws nothing for them. The posting dialog is the
// check-in's (apply.ts, usePostDialog).
import type { ChangeEvent, ReactElement, ReactNode } from "react";
import { messageText } from "./standard/errors";
import type { PluginUi } from "./standard/host";
import { fieldOf } from "./standard/json";
import type { Cadence, SprintFormat, SprintTrack } from "./sprints";
import {
  cadenceLabel, DEFAULT_FORMAT, isSprintAdmin, parseFormat, periodBefore, periodLabel, sectionProblem, SPRINT_PREFIX,
  sprintPeriod, sprintPosts, sprintSince, sprintText, sprintTracks, sprintValues, trackSlug, withFormat,
} from "./sprints";
import { memberPeople } from "./team-daily";
import type { HostChannel, HostContext, HostProfile, RelaySession, RosterPerson, VisibleEvent } from "./types";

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
/** A sprint post's text below its period line, as the Sprint section and the dialog's last sprint show it. */
const sprintBody = (content: string) => content.split("\n").slice(1).join("\n").trim();
/** The read of a track channel: none yet, its events and when they were read, or a failure. */
type SprintRead = Readonly<{ events: readonly VisibleEvent[]; at: number }> | Readonly<{ unavailable: true }> | null;
/** A small store's change signal, for useSyncExternalStore. */
function signal() {
  const listeners = new Set<() => void>();
  let version = 0;
  return {
    version: () => version,
    subscribe(listener: () => void) { listeners.add(listener); return () => { listeners.delete(listener); }; },
    bump() { version++; for (const listener of [...listeners]) listener(); },
  };
}

export function registerSprints({ ctx, joined, usePostDialog, actionButton }: SprintParts) {
  const React = ctx.react;
  const { createElement: h, useEffect, useState } = React;
  const Markdown = ctx.conversation?.ui?.Markdown;
  const markdown = (content: string) => Markdown ? h(Markdown, { content }) : h("div", { style: { whiteSpace: "pre-wrap" } }, content);

  // The sprints this device delivered (channel, then period): the dialog edits one at once, and the Sprint section
  // shows it until a read after its delivery has it.
  type Delivered = PostedMessage & Readonly<{ sentAt: number }>;
  const delivered = new Map<string, Map<string, Delivered>>();
  const deliveries = signal();
  function record(channelId: string, period: string, posted: PostedMessage) {
    const periods = delivered.get(channelId) ?? new Map<string, Delivered>();
    periods.set(period, { ...posted, sentAt: Date.now() });
    delivered.set(channelId, periods);
    deliveries.bump();
  }

  // Each track's format, read from its channel's canvas (the default until it is read, or when it holds none).
  const formats = new Map<string, SprintFormat>();
  const formatChanges = signal();
  async function loadFormat(session: RelaySession, channelId: string) {
    try {
      if (!session.canvas?.available) return;
      const head = await session.canvas.read(channelId);
      const format = parseFormat(head?.content) ?? DEFAULT_FORMAT;
      if (JSON.stringify(formats.get(channelId) ?? DEFAULT_FORMAT) === JSON.stringify(format)) return;
      formats.set(channelId, format);
      formatChanges.bump();
    } catch {}
  }
  /** Saves a track's format in its canvas, keeping the rest of the canvas as it was. */
  async function saveFormat(session: RelaySession, channelId: string, format: SprintFormat) {
    if (!session.canvas?.available) throw new Error("This Buzz cannot write the channel's canvas from a plugin.");
    const head = await session.canvas.read(channelId, { strong: true });
    await session.canvas.save(channelId, withFormat(head?.content, format), head?.id);
    formats.set(channelId, format);
    formatChanges.bump();
  }
  function useFormat(session: RelaySession, channelId: string): SprintFormat {
    React.useSyncExternalStore(formatChanges.subscribe, formatChanges.version);
    useEffect(() => { loadFormat(session, channelId); }, [session, channelId]);
    return formats.get(channelId) ?? DEFAULT_FORMAT;
  }

  const tracksOf = (session: RelaySession) => sprintTracks(joined(session));
  const readSprints = (session: RelaySession, channelId: string, now: Date, format: SprintFormat) =>
    session.read([{ kinds: [9, 40002, 40003, 5], "#h": [channelId], since: sprintSince(now, format), limit: 500 }], { fresh: true });

  /** The dialog that posts this period's sprint to a track's channel, or edits the one the viewer already posted. */
  function useSprintDialog(session: RelaySession, track: SprintTrack) {
    const channelId = track.channel.id;
    const format = useFormat(session, channelId);
    const { sections } = format;
    const form = usePostDialog(session, sections.length);
    const [period, setPeriod] = useState(() => sprintPeriod(new Date(), format));
    const [previous, setPrevious] = useState<string | undefined>(undefined);
    const [updating, setUpdating] = useState(false);
    function show() {
      const now = new Date();
      const current = sprintPeriod(now, format), before = periodBefore(current, format);
      const own = delivered.get(channelId);
      const posted = own?.get(current);
      setPeriod(current);
      setPrevious(own?.get(before)?.content);
      setUpdating(!!posted);
      const opened = form.open(posted ? sprintValues(posted.content, sections) : sections.map(() => ""), posted?.id ? posted : undefined);
      const viewer = session.viewer;
      if (!viewer) return;
      readSprints(session, channelId, now, format).then((events) => {
        const mine = sprintPosts(events, channelId, now).get(viewer);
        const found = mine?.get(current), last = mine?.get(before);
        if (!form.follow(opened)) return;
        if (last && !own?.get(before)) setPrevious(last.content);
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
      return form.send(channelId, sprintText(period, format, form.values),
        () => tracksOf(session).some((t) => t.channel.id === channelId), (posted) => record(channelId, period, posted));
    }
    const dialogEl = form.view({
      label: "Sprint", channelName: track.channel.name, heading: (updating ? "Update sprint · " : "Sprint · ") + track.name,
      note: (format.cadence === "biweekly" ? "Your sprint for " + periodLabel(period, format) + ", two weeks from Monday. "
        : "Your " + periodLabel(period, format) + ", Monday to Sunday. ") + "Only the track and the admins see #" + track.channel.name + ".",
      reference: previous && h("section", { className: "el-sprint-reference", "aria-label": "Last sprint" },
        h("strong", { className: "el-caption" }, "Last sprint"), markdown(sprintBody(previous))),
      fields: sections.map((title, i) => ({ title, optional: i > 0, rows: i ? 2 : 3,
        placeholder: i ? "" : "What will you finish this sprint?" })),
      postLabel: "Post to " + track.channel.name, canPost: !incomplete, post,
    });
    return { show, busy: form.busy, dialogEl };
  }

  function SprintAction({ session, track, label }: { session: RelaySession; track: SprintTrack; label: string }) {
    const { show, busy, dialogEl } = useSprintDialog(session, track);
    return h(React.Fragment, null,
      actionButton(label, "Your sprint in #" + track.channel.name, SPRINT_PATH, show, busy), dialogEl);
  }

  /** The composer's Sprint action, one for each sprint track the viewer is in; nothing for anyone in none. */
  function SprintActions({ session }: { session: RelaySession }) {
    React.useSyncExternalStore(session.channels.subscribeList, session.channels.list);
    const tracks = tracksOf(session);
    return tracks.length ? h(React.Fragment, null, tracks.map((track) => h(SprintAction, { key: track.channel.id, session, track,
      label: tracks.length > 1 ? "Sprint · " + track.name : "Sprint" }))) : null;
  }

  /** A track channel's sprint posts, read since the last period and every minute, again when a message arrives there
   * or the viewer posts one. */
  function useSprintRead(session: RelaySession, channelId: string, format: SprintFormat): SprintRead {
    const [read, setRead] = useState<SprintRead>(null);
    React.useSyncExternalStore(deliveries.subscribe, deliveries.version);
    useEffect(() => {
      let stopped = false, reading = false;
      async function refresh() {
        if (reading || stopped) return;
        reading = true;
        const at = Date.now();
        try {
          const events = await readSprints(session, channelId, new Date(), format);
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
      const stopListening = deliveries.subscribe(refresh);
      return () => { stopped = true; clearInterval(timer); unsubscribe?.(); stopListening(); };
    }, [session, channelId, format]);
    return read;
  }

  /** One track's members and their sprint this period (or "not posted yet"). */
  function SprintTrackView({ session, track }: { session: RelaySession; track: SprintTrack }) {
    const profiles: ReadonlyMap<string, HostProfile> = React.useSyncExternalStore(session.profiles.subscribe, session.profiles.snapshot);
    const members = track.channel.members;
    useEffect(() => {
      if (members?.length) session.profiles.ensure(members)?.catch?.(() => {});
    }, [session, members]);
    const format = useFormat(session, track.channel.id);
    const read = useSprintRead(session, track.channel.id, format);
    const now = new Date();
    const period = sprintPeriod(now, format);
    const title = h("h3", null, track.name + " · " + periodLabel(period, format));
    if (!read || "unavailable" in read)
      return h("div", { className: "el-sprint-track" }, title,
        h("p", { className: "el-sprint-status" }, read ? "Sprints unavailable" : "Loading sprints…"));
    const posts = sprintPosts(read.events, track.channel.id, now);
    const own = delivered.get(track.channel.id)?.get(period);
    const people = memberPeople(members ?? [], profiles, false).map((person) => {
      let content = person.keys.map((key) => posts.get(key)?.get(period)).find(Boolean)?.content;
      // This device's own post counts until a read made after it was sent has it.
      if (own && session.viewer && person.keys.includes(session.viewer) && own.sentAt >= read.at) content = own.content;
      return { ...person, content };
    }).sort((a, b) => Number(!a.content) - Number(!b.content) || a.name.localeCompare(b.name));
    return h("div", { className: "el-sprint-track" }, title,
      h("ul", null, people.map((person) => h("li", { key: person.id },
        h("strong", null, person.name),
        person.content ? markdown(sprintBody(person.content)) : h("span", { className: "el-sprint-status" }, "not posted yet")))));
  }

  /** The Sprint section of the Today panel and the Standups page: each sprint track the viewer is in (an admin in
   * each), or nothing for anyone in none. */
  function SprintSection({ session, page }: { session: RelaySession; page?: boolean }) {
    React.useSyncExternalStore(session.channels.subscribeList, session.channels.list);
    const tracks = tracksOf(session);
    if (!tracks.length) return null;
    return h("section", { className: "el-sprints" + (page ? " el-roster" : ""), "data-el-standups": "", "data-el-plugin": "standups",
      "aria-label": "Sprint" },
      h("h2", null, "Sprint"),
      tracks.map((track) => h(SprintTrackView, { key: track.channel.id, session, track })));
  }

  const hostUi = (): PluginUi | null => {
    try { const ui: unknown = ctx.reflect?.get?.("ui"); return isPluginUi(ui) ? ui : null; } catch { return null; }
  };
  /** Runs a Settings action: busy while it runs, its error shown, its success message after. */
  function useAction() {
    const [busy, setBusy] = useState(false);
    const [problem, setProblem] = useState("");
    const [done, setDone] = useState("");
    async function run(action: () => Promise<unknown>, success: string, failure: string) {
      setBusy(true); setProblem(""); setDone("");
      try {
        await action();
        setDone(success);
      } catch (error) {
        setProblem(failure + ": " + (messageText(error) || "Buzz did not confirm it."));
      } finally { setBusy(false); }
    }
    const notes = [problem && h("p", { key: "problem", role: "alert" }, problem), done && h("p", { key: "done", role: "status" }, done)];
    return { busy, run, notes };
  }

  /** One track in Settings: its format (cadence and sections) and its people, with Add and Remove. */
  function TrackSettings({ session, track, ui, people }: { session: RelaySession; track: SprintTrack; ui: PluginUi; people: readonly RosterPerson[] }) {
    const profiles: ReadonlyMap<string, HostProfile> = React.useSyncExternalStore(session.profiles.subscribe, session.profiles.snapshot);
    const id = track.channel.id;
    const format = useFormat(session, id);
    const [draft, setDraft] = useState<Readonly<{ cadence: Cadence; sections: string }> | null>(null);
    const [pick, setPick] = useState("");
    const { busy, run, notes } = useAction();
    const shown = draft ?? { cadence: format.cadence, sections: format.sections.join("\n") };
    const sections = shown.sections.split("\n").map((s) => s.trim()).filter(Boolean);
    const invalid = sectionProblem(sections);
    const members = memberPeople(track.channel.members ?? [], profiles, false);
    const addable = people.filter((p) => !p.keys.some((key) => track.channel.members?.includes(key)));
    const canChange = typeof session.memberAdditions?.add === "function" && !!session.memberAdministration?.available;
    const save = () => run(() => saveFormat(session, id, shown.cadence === "biweekly"
      ? { cadence: "biweekly", start: format.cadence === "biweekly" && format.start ? format.start : sprintPeriod(new Date(), DEFAULT_FORMAT), sections }
      : { cadence: "weekly", sections }).then(() => setDraft(null)), "Saved the format of #" + track.channel.name + ".", "Couldn’t save the format");
    const add = () => run(() => session.memberAdditions.add(id, pick).then(() => setPick("")),
      "Added " + (people.find((p) => p.id === pick)?.name ?? "them") + " to #" + track.channel.name + ".", "Couldn’t add them");
    const remove = (person: RosterPerson) => run(async () => {
      await session.memberAdministration.refresh(id);
      const role = session.memberAdministration.snapshot(id).authority.roles[person.id] ?? "member";
      await session.memberAdministration.run(id, { pubkey: person.id, expectedRole: role, role: "remove" });
    }, "Removed " + person.name + " from #" + track.channel.name + ".", "Couldn’t remove " + person.name);
    return h("section", { className: "el-sprint-track", "aria-label": track.name },
      h("strong", null, track.name + " · #" + track.channel.name),
      h(ui.Field, { label: "Cadence" },
        h("select", { value: shown.cadence, disabled: busy, "aria-label": "Cadence",
          onChange: (e: ChangeEvent<HTMLSelectElement>) => setDraft({ ...shown, cadence: e.target.value === "biweekly" ? "biweekly" : "weekly" }) },
          h("option", { value: "weekly" }, "Weekly, Monday to Sunday"),
          h("option", { value: "biweekly" }, "Every two weeks, Monday to Sunday"))),
      h(ui.Field, { label: "Sections", description: "One per line, in order." },
        h("textarea", { rows: 3, value: shown.sections, disabled: busy, "aria-label": "Sections",
          onChange: (e: ChangeEvent<HTMLTextAreaElement>) => setDraft({ ...shown, sections: e.target.value }) })),
      draft && invalid && h("p", { className: "el-sprint-status" }, invalid),
      h(ui.Button, { size: "sm", disabled: busy || !draft || !!invalid, onClick: save }, "Save format"),
      h("ul", { "aria-label": "People in " + track.name }, members.map((person) => h("li", { key: person.id },
        h("span", null, person.name),
        canChange && h(ui.Button, { size: "sm", variant: "subtle", disabled: busy, onClick: () => remove(person) }, "Remove")))),
      !members.length && h("p", { className: "el-sprint-status" }, "No one yet."),
      canChange ? h(ui.Field, { label: "Add people" },
        h("select", { value: pick, disabled: busy, "aria-label": "Add people",
          onChange: (e: ChangeEvent<HTMLSelectElement>) => setPick(e.target.value) },
          h("option", { value: "" }, "Choose someone"),
          addable.map((person) => h("option", { key: person.id, value: person.id }, person.name))))
        : h("p", { className: "el-sprint-status" }, "Add or remove people from the channel's member list in Buzz."),
      canChange && h(ui.Button, { size: "sm", disabled: busy || !pick, onClick: add }, "Add"),
      ...notes);
  }

  /** Settings' contents: who is in which track, each track, and a new track. */
  function SettingsBody({ session, daily, ui }: { session: RelaySession; daily: HostChannel; ui: PluginUi }) {
    const profiles: ReadonlyMap<string, HostProfile> = React.useSyncExternalStore(session.profiles.subscribe, session.profiles.snapshot);
    React.useSyncExternalStore(session.channels.subscribeList, session.channels.list);
    const [name, setName] = useState("");
    const { busy, run, notes } = useAction();
    const tracks = tracksOf(session);
    const people = memberPeople(daily.members ?? [], profiles, false);
    const slug = trackSlug(name);
    const channelName = SPRINT_PREFIX + slug;
    const taken = session.channels.list().channels.some((c) => c.name === channelName);
    const invalid = !slug ? "Name the track." : taken ? "#" + channelName + " already exists." : "";
    const create = () => run(async () => {
      if (!session.channelCreation?.available) throw new Error("This Buzz cannot create channels from a plugin.");
      await session.channelCreation.create({ name: channelName, visibility: "private" });
      setName("");
    }, "Created #" + channelName + " with the default format. Add its people below.", "Couldn’t create #" + channelName);
    return h("div", { className: "el-sprint-settings", "data-el-standups": "", "data-el-plugin": "standups" },
      h("section", { "aria-label": "People" }, h("h3", null, "People in #" + daily.name),
        h("ul", null, people.map((person) => {
          const on = tracks.filter((t) => person.keys.some((key) => t.channel.members?.includes(key))).map((t) => t.name);
          return h("li", { key: person.id }, h("span", null, person.name), h("span", null, on.join(", ") || "None"));
        }))),
      h("section", { "aria-label": "Sprint tracks" }, h("h3", null, "Sprint tracks"),
        tracks.length ? tracks.map((track) => h(TrackSettings, { key: track.channel.id, session, track, ui, people }))
          : h("p", { className: "el-sprint-status" }, "No sprint tracks yet."),
        h("p", { className: "el-sprint-status" }, "A sprint channel's members are its track. A track with no saved format posts " +
          cadenceLabel(DEFAULT_FORMAT).toLowerCase() + ": " + DEFAULT_FORMAT.sections.join(", ") + ".")),
      h("section", { "aria-label": "New sprint track" }, h("h3", null, "New sprint track"),
        h(ui.Field, { label: "Track name", description: slug ? "Creates the private channel #" + channelName + "." : undefined },
          h(ui.Input, { value: name, placeholder: "Growth", disabled: busy, onValueChange: setName })),
        name && invalid && h("p", { className: "el-sprint-status" }, invalid),
        h(ui.Button, { variant: "prominent", disabled: busy || !!invalid, onClick: create },
          busy ? "Creating…" : slug ? "Create #" + channelName : "Create track"),
        ...notes));
  }

  /** The Standups page's Settings, for the three admins only (by key): nothing for anyone else. */
  function SprintSettings({ session, daily }: { session: RelaySession; daily: HostChannel }) {
    const [open, setOpen] = useState(false);
    const ui = hostUi();
    if (!isSprintAdmin(session.viewer) || !ui) return null;
    return h("div", { className: "el-sprint-admin", "data-el-standups": "", "data-el-plugin": "standups" },
      h(ui.Button, { size: "sm", variant: "subtle", onClick: () => setOpen(true) }, "Settings"),
      h(ui.Dialog, { open, onOpenChange: setOpen, title: "Sprint tracks",
        description: "Tracks that run their own sprint post it in their private channel. Everyone else is in no track.",
        actions: h(ui.Button, { variant: "prominent", onClick: () => setOpen(false) }, "Done") },
      open && h(SettingsBody, { session, daily, ui })));
  }

  return { SprintActions, SprintSection, SprintSettings };
}
export type Sprints = ReturnType<typeof registerSprints>;

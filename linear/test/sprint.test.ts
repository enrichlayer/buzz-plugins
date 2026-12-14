// Weekly sprint tracks (src/sprint.ts, src/sprint-ui.ts): only members of a track team (SPRINT_TRACKS) see the Sprint tab
// and the For you reminder; saving writes the viewer's issue for the week (title, team, assignee, cycle, sections),
// updates it on a second save, starts a new one on Monday in the viewer's time zone, and keeps the issue's "blocked by"
// relations equal to the keys under Blockers.
import test from "node:test";
import assert from "node:assert/strict";
import type { TestContext } from "node:test";
import { JSDOM } from "jsdom";
import React from "react";
import type { ComponentType, ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { graphqlRequest, host, present } from "./helpers.ts";
import {
  apply, blockerChanges, blockerKeys, linearSprintRoute, parseSprintDescription, previousWeek, SPRINT_REMINDER, SPRINT_TRACKS,
  sprintDescription, sprintTitle, sprintWeek,
} from "./plugin.ts";

process.env.TZ = "Asia/Bangkok";

test("sprintWeek: the Monday of the week in the viewer's time zone", () => {
  // Sunday 20 December 20:00 UTC is already Monday 21 December 03:00 in Bangkok.
  const sundayNightUtc = new Date("2026-12-20T20:00:00Z");
  assert.equal(sprintWeek(sundayNightUtc, "Asia/Bangkok"), "2026-12-21");
  assert.equal(sprintWeek(sundayNightUtc, "UTC"), "2026-12-14");
  assert.equal(sprintWeek(new Date("2026-12-21T05:00:00Z"), "America/Los_Angeles"), "2026-12-14");
  // Without a zone it is the viewer's own (TZ above).
  assert.equal(sprintWeek(sundayNightUtc), "2026-12-21");
  assert.equal(sprintWeek(new Date("2026-12-27T16:59:00Z")), "2026-12-21", "Sunday 23:59 in Bangkok is still that week");
  assert.equal(sprintWeek(new Date("2026-12-27T17:00:00Z")), "2026-12-28", "Monday 00:00 in Bangkok starts the next");
  assert.equal(previousWeek("2027-01-04"), "2026-12-28");
  assert.deepEqual(SPRINT_TRACKS, ["GSP"]);
});

test("Sprint text: title, the three sections as headings, read back, and blocker keys", () => {
  assert.equal(sprintTitle("Coop", "2026-12-21"), "Sprint: Coop, week of 2026-12-21");
  const sections = { objectives: "Ship the lander", blockers: "Waiting on GRO-1478 and gro-12, GRO-1478 again; ENG-7", notes: "Out Friday" };
  const description = sprintDescription(sections);
  assert.equal(description, "## Weekly objectives\n\nShip the lander\n\n## Blockers / dependencies\n\nWaiting on GRO-1478 and gro-12, GRO-1478 again; ENG-7\n\n## Notes\n\nOut Friday");
  assert.deepEqual(parseSprintDescription(description), sections);
  assert.deepEqual(blockerKeys(sections.blockers), ["GRO-1478", "ENG-7"]);
  const issue = { id: "s", identifier: "GSP-1", title: "", url: "", description: "", assignee: null,
    inverseRelations: { nodes: [
      { id: "rel-a", type: "blocks", issue: { id: "a", identifier: "GRO-1" } },
      { id: "rel-b", type: "blocks", issue: { id: "b", identifier: "GRO-2" } },
      { id: "rel-c", type: "related", issue: { id: "c", identifier: "GRO-3" } }] } };
  assert.deepEqual(blockerChanges(issue, ["GRO-2", "GRO-3", "GSP-1"]), { add: ["GRO-3"], remove: ["rel-a"] });
});

/** A sprint issue as the fake Linear keeps it. */
type FakeIssue = { id: string; identifier: string; title: string; url: string; description: string; teamId: string; cycleId: string | null;
  assignee: { id: string; name: string; displayName: string } | null; blockers: { id: string; issueId: string }[] };
type Input = Readonly<Record<string, unknown>>;

const GSP = { id: "team-gsp", key: "GSP", name: "Growth Sprint" };
const GRO = { id: "team-gro", key: "GRO", name: "Growth" };
const me = { id: "user-me", name: "Coop", displayName: "coop" };
const rae = { id: "user-rae", name: "Rae", displayName: "rae" };

/** A stand-in for Linear: the viewer's teams, the sprint track's week and the sprint writes, recorded. */
function fakeLinear({ teams = [GSP, GRO], cycle = "cycle-1" as string | null } = {}) {
  const issues: FakeIssue[] = [];
  const others = new Map([["GRO-1478", "id-1478"], ["GRO-2", "id-2"]]);
  const writes: { name: string; variables: Input }[] = [];
  let relation = 0;
  const reply = (data: unknown) => ({ status: 200, body: JSON.stringify({ data }) });
  const shape = (issue: FakeIssue) => ({
    id: issue.id, identifier: issue.identifier, title: issue.title, url: issue.url, description: issue.description, assignee: issue.assignee,
    inverseRelations: { nodes: issue.blockers.map((blocker) => ({ id: blocker.id, type: "blocks",
      issue: { id: blocker.issueId, identifier: [...others].find(([, id]) => id === blocker.issueId)?.[0] ?? "" } })) },
  });
  async function request({ body }: { body: string }) {
    const { query, variables } = graphqlRequest(body);
    const name = present(/^\s*(?:query|mutation) (\w+)/.exec(query))[1];
    const vars = variables as Input;
    switch (name) {
      case "SprintViewer": return reply({ viewer: { ...me, teamMemberships: { nodes: teams.map((team) => ({ team })) } } });
      case "SprintWeek": {
        // The filter the plugin sends: the team, and titles ending with this week or last week.
        const filter = vars.filter as { team: { id: { eq: string } }; or: { title: { endsWith: string } }[] };
        const suffixes = filter.or.map((item) => item.title.endsWith);
        return reply({
          team: { ...GSP, activeCycle: cycle ? { id: cycle, startsAt: "", endsAt: "" } : null,
            members: { nodes: [{ ...me, active: true }, { ...rae, active: true }] } },
          issues: { nodes: issues.filter((issue) => issue.teamId === filter.team.id.eq && suffixes.some((suffix) => issue.title.endsWith(suffix))).map(shape) },
        });
      }
      case "CreateSprint": {
        writes.push({ name, variables: vars });
        const input = vars.input as Input;
        const n = issues.length + 1;
        const issue: FakeIssue = { id: `sprint-${n}`, identifier: `GSP-${n}`, url: `https://linear.app/el/issue/GSP-${n}`, title: String(input.title),
          description: String(input.description), teamId: String(input.teamId), cycleId: (input.cycleId as string | undefined) ?? null,
          assignee: input.assigneeId === me.id ? me : null, blockers: [] };
        issues.push(issue);
        return reply({ issueCreate: { success: true, issue: shape(issue) } });
      }
      case "UpdateSprint": {
        writes.push({ name, variables: vars });
        const issue = present(issues.find((item) => item.id === vars.id));
        const input = vars.input as Input;
        Object.assign(issue, { title: input.title, description: input.description, cycleId: input.cycleId ?? issue.cycleId });
        return reply({ issueUpdate: { success: true, issue: shape(issue) } });
      }
      case "SprintBlocker": return reply({ issue: others.has(String(vars.id)) ? { id: others.get(String(vars.id)), identifier: vars.id } : null });
      case "AddBlocker": {
        writes.push({ name, variables: vars });
        const input = vars.input as Input;
        present(issues.find((item) => item.id === input.relatedIssueId)).blockers.push({ id: `rel-${++relation}`, issueId: String(input.issueId) });
        return reply({ issueRelationCreate: { success: true } });
      }
      case "RemoveBlocker": {
        writes.push({ name, variables: vars });
        for (const issue of issues) issue.blockers = issue.blockers.filter((blocker) => blocker.id !== vars.id);
        return reply({ issueRelationDelete: { success: true } });
      }
      case "Assigned": return reply({ organization: { name: "EL" }, viewer: { id: me.id, displayName: "Me", assignedIssues: { nodes: [], pageInfo: { hasNextPage: false, endCursor: null } } } });
      default: return reply({});
    }
  }
  return { request, issues, writes };
}

/** What apply registered that these tests draw. */
type Drawn = Readonly<{ component: ComponentType<Record<string, unknown>>; route?: Readonly<{ validate(params: unknown): boolean }> }>;
type Card = Readonly<{ component: ComponentType<{ Row: ComponentType<RowProps> }> }>;
type RowProps = Readonly<{ label: string; icon?: ReactNode; destination: Readonly<Record<string, unknown>> }>;

function harness(t: TestContext, api: ReturnType<typeof fakeLinear>) {
  const { window } = new JSDOM("<main></main><aside></aside>", { url: "https://buzz.test/" });
  Object.assign(globalThis, { window, document: window.document, localStorage: window.localStorage, IS_REACT_ACT_ENVIRONMENT: true });
  localStorage.setItem("enrichlayer.linear.api-key.v1", "lin_api_test");
  // React's old-browser input polyfill (React loaded before this window) listens with attachEvent.
  Object.assign(window.HTMLElement.prototype, { attachEvent() {}, detachEvent() {} });
  const root = createRoot(present(document.querySelector("main")));
  const cardRoot = createRoot(present(document.querySelector("aside")));
  t.after(async () => {
    await React.act(() => { root.unmount(); cardRoot.unmount(); });
    window.close();
    for (const name of ["window", "document", "localStorage", "IS_REACT_ACT_ENVIRONMENT"]) Reflect.deleteProperty(globalThis, name);
  });
  const registered: { page?: Drawn; card?: Card } = {};
  apply(host({
    react: React,
    reflect: { get: (name: string) => (name === "sidebarSections" ? { registerCard: (value: Card) => { registered.card = value; } } : undefined) },
    pages: { register: (value: Drawn) => { registered.page = value; } },
    panels: { register() {} },
    host: { request: api.request },
  }));
  const rows: RowProps[] = [];
  const Row = (props: RowProps) => { rows.push(props); return React.createElement("div", { "data-row": props.label }, props.label); };
  return {
    registered,
    rows,
    openPage: (props: Record<string, unknown> = {}) => React.act(async () => root.render(React.createElement(present(registered.page).component, props))),
    openCard: () => React.act(async () => cardRoot.render(React.createElement(present(registered.card).component, { Row }))),
  };
}

async function settle(condition: () => unknown, label: string, tries = 40) {
  for (let i = 0; i < tries && !condition(); i += 1) await React.act(async () => new Promise((resolve) => setTimeout(resolve, 0)));
  assert.ok(condition(), `${label}: ${document.body.textContent?.slice(0, 400)}`);
}
const buttonNamed = (text: string) => [...document.querySelectorAll("button")].find((button) => button.textContent === text);
const reminder = () => document.querySelector(`aside [data-row="${SPRINT_REMINDER}"]`);
// React was loaded before this jsdom window existed, so it notices typed text through its keyup polyfill.
function fill(label: string, value: string) {
  const area = present(document.querySelector<HTMLTextAreaElement>(`textarea[aria-label="${label}"]`));
  area.focus();
  present(Object.getOwnPropertyDescriptor(window.HTMLTextAreaElement.prototype, "value")?.set).call(area, value);
  area.dispatchEvent(new window.Event("input", { bubbles: true }));
  area.dispatchEvent(new window.Event("keyup", { bubbles: true }));
}
async function saveSprint(objectives: string, blockers: string, notes: string) {
  await React.act(async () => {
    fill("Weekly objectives", objectives);
    fill("Blockers / dependencies", blockers);
    fill("Notes", notes);
  });
  await React.act(async () => present(document.querySelector<HTMLFormElement>(".el-sprint-form")).requestSubmit());
  await settle(() => /^Saved GSP-/.test(document.querySelector(".el-sprint-form [role=status], .el-sprint-form [role=alert]")?.textContent ?? ""), "saved");
}

test("Someone on no sprint track sees no Sprint tab and no reminder", async (t) => {
  const api = fakeLinear({ teams: [GRO] });
  const { openPage, openCard } = harness(t, api);
  await openPage();
  await openCard();
  await settle(() => buttonNamed("Board"), "the page");
  await React.act(async () => new Promise((resolve) => setTimeout(resolve, 0)));
  assert.equal(buttonNamed("Sprint"), undefined);
  assert.equal(reminder(), null);
  assert.equal(document.querySelector(".el-sprint"), null);
  // A Sprint link falls back to the list.
  await openPage({ navigation: { target: { kind: "plugin", route: { params: { view: "sprint" } } } } });
  await settle(() => document.querySelector("[data-linear-view=list]"), "the list");
  assert.equal(document.querySelector(".el-sprint"), null);
});

test("A track member sees the Sprint tab and the reminder until this week's sprint is saved", async (t) => {
  const api = fakeLinear();
  const { registered, rows, openPage, openCard } = harness(t, api);
  assert.ok(present(present(registered.page).route).validate({ view: "sprint" }));
  assert.equal(linearSprintRoute({ view: "sprint", extra: "1" }), false);
  await openCard();
  await settle(() => reminder(), "the reminder");
  assert.deepEqual(present(rows.find((row) => row.label === SPRINT_REMINDER)).destination,
    { version: 1, kind: "plugin", pluginId: "enrichlayer.linear", pageId: "issues", params: { view: "sprint" } });
  await openPage({ navigation: { target: { kind: "plugin", route: { params: { view: "sprint" } } } } });
  await settle(() => document.querySelector(".el-sprint-form"), "the Sprint tab from the reminder's link");
  assert.equal(present(buttonNamed("Sprint")).getAttribute("aria-pressed"), "true");
  // All three sections are required, and none says optional.
  const labels = [...document.querySelectorAll(".el-sprint-form textarea")].map((area) => area.getAttribute("aria-label"));
  assert.deepEqual(labels, ["Weekly objectives", "Blockers / dependencies", "Notes"]);
  assert.ok([...document.querySelectorAll(".el-sprint-form textarea")].every((area) => area.hasAttribute("required")));
  assert.doesNotMatch(present(document.querySelector(".el-sprint-form")).textContent ?? "", /optional/i);
  assert.equal(present(buttonNamed("Save sprint")).disabled, true, "Save waits for all three sections");
  const members = () => [...document.querySelectorAll<HTMLElement>("[data-sprint-member]")].map((item) => item.textContent);
  assert.deepEqual(members(), ["Coop · not set yet", "Rae · not set yet"]);
  await saveSprint("Ship the lander", "None", "Out Friday");
  await settle(() => reminder() === null, "the reminder goes once saved");
  assert.deepEqual(members(), ["Coop · GSP-1", "Rae · not set yet"]);
});

test("Save creates this week's issue, a second save updates it, and Monday starts a new one", async (t) => {
  // Sunday 20 December 2026, 22:00 in Bangkok.
  t.mock.timers.enable({ apis: ["Date"], now: Date.parse("2026-12-20T15:00:00Z") });
  const api = fakeLinear();
  const { openPage } = harness(t, api);
  await openPage({ navigation: { target: { kind: "plugin", route: { params: { view: "sprint" } } } } });
  await settle(() => document.querySelector(".el-sprint-form"), "the Sprint tab");
  assert.match(present(document.querySelector(".el-sprint-track h2")).textContent ?? "", /week of 2026-12-14/);
  await saveSprint("Ship the lander", "None yet", "Out Friday");
  const created = present(api.writes.find((write) => write.name === "CreateSprint")).variables.input;
  assert.deepEqual(created, {
    title: "Sprint: Coop, week of 2026-12-14", teamId: GSP.id, assigneeId: me.id, cycleId: "cycle-1",
    description: "## Weekly objectives\n\nShip the lander\n\n## Blockers / dependencies\n\nNone yet\n\n## Notes\n\nOut Friday",
  });
  await settle(() => buttonNamed("Update sprint"), "the form now updates");
  await saveSprint("Ship the lander and the pricing table", "None yet", "Out Friday");
  assert.equal(api.issues.length, 1, "the second save that week updates the same issue");
  const updated = present(api.writes.find((write) => write.name === "UpdateSprint")).variables;
  assert.equal(updated.id, "sprint-1");
  assert.match(String((updated.input as Readonly<Record<string, unknown>>).description), /Ship the lander and the pricing table/);

  // Monday 00:30 in Bangkok (still Sunday in UTC): a new week, a new issue, and last week's above the form.
  t.mock.timers.setTime(Date.parse("2026-12-20T17:30:00Z"));
  await React.act(async () => present(buttonNamed("List")).click());
  await React.act(async () => present(buttonNamed("Sprint")).click());
  await settle(() => /week of 2026-12-21/.test(document.querySelector(".el-sprint-track h2")?.textContent ?? ""), "the new week");
  assert.match(present(document.querySelector(".el-sprint-last-week")).textContent ?? "", /Last week · GSP-1.*Ship the lander and the pricing table/);
  await saveSprint("Week two", "None", "None");
  assert.deepEqual(api.issues.map((issue) => issue.title), ["Sprint: Coop, week of 2026-12-14", "Sprint: Coop, week of 2026-12-21"]);
});

test("Save without a running cycle puts the issue in no cycle", async (t) => {
  const api = fakeLinear({ cycle: null });
  const { openPage } = harness(t, api);
  await openPage({ navigation: { target: { kind: "plugin", route: { params: { view: "sprint" } } } } });
  await settle(() => document.querySelector(".el-sprint-form"), "the Sprint tab");
  await saveSprint("Ship", "None", "None");
  assert.equal("cycleId" in (present(api.writes.find((write) => write.name === "CreateSprint")).variables.input as object), false);
});

test("Blocker keys become blocked-by relations, and keys taken out are removed", async (t) => {
  const api = fakeLinear();
  const { openPage } = harness(t, api);
  await openPage({ navigation: { target: { kind: "plugin", route: { params: { view: "sprint" } } } } });
  await settle(() => document.querySelector(".el-sprint-form"), "the Sprint tab");
  await saveSprint("Ship", "Waiting on GRO-1478 and GRO-2", "None");
  const blockedBy = () => present(api.issues[0]).blockers.map((blocker) => blocker.issueId).sort();
  assert.deepEqual(blockedBy(), ["id-1478", "id-2"]);
  assert.deepEqual(api.writes.filter((write) => write.name === "AddBlocker").map((write) => write.variables.input),
    [{ issueId: "id-1478", relatedIssueId: "sprint-1", type: "blocks" }, { issueId: "id-2", relatedIssueId: "sprint-1", type: "blocks" }]);
  await settle(() => buttonNamed("Update sprint"), "the form now updates");
  await saveSprint("Ship", "Only GRO-2 now, and GRO-404", "None");
  assert.deepEqual(blockedBy(), ["id-2"]);
  assert.equal(api.writes.filter((write) => write.name === "RemoveBlocker").length, 1);
  assert.equal(api.writes.filter((write) => write.name === "AddBlocker").length, 2, "GRO-2 is not added twice");
  assert.match(present(document.querySelector(".el-sprint-form [role=alert]")).textContent ?? "", /not linked as blockers: GRO-404/);
});

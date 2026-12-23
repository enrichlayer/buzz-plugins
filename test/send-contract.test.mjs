// Every event our plugins send, built by the plugin's own code, checked against what Buzz desktop signs
// (test/buzz-validation.mjs, a port of block/buzz-app's signing checks at each Buzz version in BUZZ_VALIDATION, from
// 1.0.12 to the newest preview, since teammates run all of them on macOS and Ubuntu).
// A send Buzz refuses stays in the person's outbox as failed, and 256 of them stop all their sends
// (docs/postmortems/2026-12-16-status-reports-filled-outbox.md, AGENTS.md "Sending events through Buzz").
//
// - SENDS lists each send path: the call site in the plugin's src/ and how the test builds its real event (the
//   plugin's exported builder from plugin.js, a source module where the builder is not exported, the plugin's agent
//   tool against a fake client, or the call site's own text run against Buzz's message builders).
// - KNOWN_REFUSED lists the sends Buzz refuses today and why each is tolerated. A refused send not in it fails, and so
//   does an entry Buzz no longer refuses: the table only shrinks.
// - The last test finds every send call in the plugins' src/ and fails on one no SENDS entry covers.
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { registerHooks } from "node:module";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { BUZZ_VALIDATION, RULE_SETS, buzzConversation, buzzMessages, checkSend } from "./buzz-validation.mjs";

const root = fileURLToPath(new URL("../", import.meta.url));
const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
const plugin = (folder) => import(new URL(`../${folder}/plugin.js`, import.meta.url).href);

// A builder a plugin does not export is imported from its source, which Node runs with type stripping; the source
// imports without extensions (Vite resolves them for the build), so this resolves "./x" to "./x.ts" for it.
registerHooks({
  resolve(specifier, context, next) {
    if (/^\.\.?\//.test(specifier) && !/\.[cm]?[jt]sx?$/.test(specifier) && context.parentURL?.endsWith(".ts")) {
      for (const suffix of [".ts", "/index.ts"]) {
        const url = new URL(specifier + suffix, context.parentURL);
        if (existsSync(fileURLToPath(url))) return next(url.href, context);
      }
    }
    return next(specifier, context);
  },
});
const source = (path) => import(new URL(`../${path}`, import.meta.url).href);

const hex = (n) => n.toString(16).padStart(64, "0");
const ME = "a".repeat(64);
const AGENT = "b".repeat(64);
const OTHER = "c".repeat(64);
const CHANNEL = "8f6c2a51-6b0e-4f6e-9b1a-3c2d4e5f6a7b";
const NOW = Math.floor(Date.now() / 1000);

/** An outbox that records each input it is given and reports it accepted. */
function capturingOutbox() {
  const sent = [];
  const items = [];
  const listeners = new Set();
  return {
    sent,
    supports: () => true,
    send(input) {
      sent.push(input);
      const id = hex(0xe000 + sent.length);
      items.push({ event: { id }, delivery: "accepted" });
      queueMicrotask(() => { for (const listener of listeners) listener(); });
      return id;
    },
    snapshot: () => items,
    subscribe: (listener) => { listeners.add(listener); return () => listeners.delete(listener); },
    observeSend: () => () => {},
  };
}

/** A session whose messages and conversation are Buzz's builders (buzz-validation.mjs) over a capturing outbox. */
function buzzSession(find) {
  const outbox = capturingOutbox();
  return { outbox, session: { viewer: ME, outbox, messages: buzzMessages(outbox, find) }, conversation: buzzConversation() };
}

/**
 * Runs the call at a send site: `snippet`, the call's exact text in `file`, evaluated with `scope` as its variables.
 * The text must appear in the file exactly once, so a changed call fails here until its entry is updated.
 */
async function callSite(file, snippet, scope) {
  const text = read(file);
  assert.equal(text.split(snippet).length - 1, 1, `${file}: the send call ${JSON.stringify(snippet)} must appear exactly once`);
  const names = Object.keys(scope);
  return await new Function(...names, `return (${snippet});`)(...names.map((name) => scope[name]));
}

/** The inputs a site's call hands to the outbox, with `scope` built around a session of Buzz's builders. */
async function sentBy(file, snippet, scope = () => ({}), find = () => undefined) {
  const { outbox, session, conversation } = buzzSession(find);
  await callSite(file, snippet, { session, ...await scope({ session, outbox, conversation }) });
  return outbox.sent;
}

// ---------------------------------------------------------------------------------------------------------------
// Fixtures the builders take: what the plugins' own tests use.

/** A kind-1618 review root (review/test/conversion.test.ts reviewRoot), with a Buzz conversation when given one. */
const reviewRoot = (conversation) => ({
  id: hex(0x1618), pubkey: OTHER, kind: 1618, created_at: NOW - 100, content: "Fix the parser", sig: "",
  tags: [["a", `30617:${AGENT}:repository`], ["c", "d".repeat(40)], ["merge-base", "e".repeat(40)], ["subject", "Fix the parser"],
    ["branch-name", "feature/parser"], ["p", ME], ["h", CHANNEL], ...(conversation ? [["e", conversation, "", "buzz-session"]] : [])],
});

/** An agent client over `events` (coding/test/conversion.test.ts fakeClient): reads filter them, publishes add to them. */
function agentClient(events) {
  const published = [];
  const matches = (event, filter) => (!filter.kinds || filter.kinds.includes(event.kind)) && (!filter.ids || filter.ids.includes(event.id)) &&
    (!filter.authors || filter.authors.includes(event.pubkey)) && (filter.since === undefined || event.created_at >= filter.since) &&
    Object.entries(filter).every(([key, values]) => !key.startsWith("#") || event.tags.some((tag) => tag[0] === key.slice(1) && values.includes(tag[1])));
  let clock = NOW;
  return {
    published,
    client: {
      pubkey: AGENT, key: "member-key",
      query: async (filters) => filters.flatMap((filter) => events.filter((event) => matches(event, filter))
        .sort((a, b) => b.created_at - a.created_at).slice(0, filter.limit ?? Infinity)),
      publish: async (template) => {
        published.push(template);
        const event = { ...template, id: hex(0x9000 + published.length), pubkey: AGENT, created_at: ++clock, sig: "0".repeat(128) };
        events.push(event);
        return event;
      },
      effectiveEdit: async (original) => events.filter((e) => e.kind === 40003 && e.tags.some((t) => t[0] === "e" && t[1] === original)).at(-1) ??
        events.find((e) => e.id === original),
    },
  };
}

async function codingTools() {
  const coding = await plugin("coding");
  const tools = {};
  coding.registerCodingAgentTools({ addTool: (tool) => { tools[tool.name] = tool; }, addInstructions: () => {} });
  return { coding, tools };
}
const THREAD = { channel: CHANNEL, root: hex(0xa0) };

/** coding_ask_question's anchor, then its receipt once a person answered: [anchor, receipt]. answerEvent makes
 * the tool return at once instead of polling for an answer. */
let codingQuestionSent;
const codingQuestion = () => (codingQuestionSent ??= askCodingQuestion());
async function askCodingQuestion() {
  const { coding, tools } = await codingTools();
  const events = [];
  const { client, published } = agentClient(events);
  const args = { key: "pick-colour", question: "Which colour?", options: ["Red", "Blue"], allowOther: true, answerEvent: hex(0xdead) };
  await tools.coding_ask_question.call(client, THREAD, args);
  const anchor = events.at(-1);
  const prompt = coding.parseChoice(anchor.content);
  events.push({ id: hex(0xb1), pubkey: ME, kind: 9, created_at: anchor.created_at + 1, sig: "", content: `!choose ${prompt.id} option2`,
    tags: [["h", CHANNEL], ["e", THREAD.root, "", "root"], ["e", anchor.id, "", "reply"]] });
  await tools.coding_ask_question.call(client, THREAD, args);
  assert.equal(published.length, 2, "coding_ask_question published its anchor and its receipt");
  return published;
}

/** coding_update_plan's plan message, then its edit: [plan, edit]. */
let codingPlanSent;
const codingPlan = () => (codingPlanSent ??= updateCodingPlan());
async function updateCodingPlan() {
  const { tools } = await codingTools();
  const { client, published } = agentClient([]);
  const created = JSON.parse(await tools.coding_update_plan.call(client, THREAD, { items: [{ text: "Write tests", status: "in_progress", criterion: "Tests pass" }] }));
  await tools.coding_update_plan.call(client, THREAD, { items: [{ text: "Write tests", status: "done", criterion: "Tests pass" }], ifRevision: created.planEvent });
  assert.equal(published.length, 2, "coding_update_plan published its plan and its edit");
  return published;
}

async function enrichEntries() {
  const enrich = await plugin("enrich");
  const person = JSON.parse(read("enrich/test/fixtures/person.json"));
  const companyProfile = JSON.parse(read("enrich/test/fixtures/company-full.json"));
  const company = enrich.pickCompany({ companyName: "Brightline Robotics", logoUrl: "https://logos.example.com/brightline.png",
    domain: { resolved: "brightline.example", original: "brightline.example", alternatives: [] }, industry: "Robotics", employeeCount: 140,
    location: "Pittsburgh", networkPageUrl: "https://www.example.com/company/brightline-robotics" });
  const at = Date.now();
  return {
    enrich,
    entry: { key: "profile:dana-whitfield-demo", kind: "profile", value: "dana-whitfield-demo", label: "dana-whitfield-demo", at, profile: person, sections: "all" },
    companyEntry: { key: "company:brightline.example", at, company, profile: companyProfile, profileAt: at },
  };
}

// ---------------------------------------------------------------------------------------------------------------

/**
 * One send at a call site whose own text the test runs: `snippet` is the call's exact text in `file`, run against
 * Buzz's message builders over a capturing outbox, with the variables `scope({ session, outbox, conversation })` gives.
 */
const atSite = (id, file, snippet, scope = () => ({}), find) => ({ id, sites: [[file, snippet]], inputs: () => sentBy(file, snippet, scope, find) });
/** A scope that needs a module first: `load()` resolves it, then `scope(module)` is the site's scope. */
const using = (load, scope) => async (context) => scope(await load())(context);

/**
 * Every send path. id: plugin/send. sites: [file, the call's exact text] the send goes through (the coverage test
 * below). via: "outbox" (session.outbox, messages, conversation.publish) or "agent" (an agent tool's client.publish).
 * inputs(): the inputs the plugin hands to Buzz, built by its own code.
 */
const SENDS = [
  atSite("alerts/ack", "alerts/src/apply.ts", 'session.messages.reply(channel, root, "ack", [publisher])',
    () => ({ channel: CHANNEL, root: hex(1), publisher: OTHER })),
  atSite("annotations/comment", "annotations/src/observer.ts",
    "connection.session.messages.reply(\n        operation.channelId,\n        root,\n        annotationContent({ ...operation, ...(revision ? { revision } : {}) }, comment),\n      )",
    using(() => plugin("annotations"), ({ annotationContent }) => ({ session }) => ({
      connection: { session }, root: hex(2), annotationContent, revision: null, comment: "Why a fox?",
      operation: { channelId: CHANNEL, messageId: hex(2), kind: "prose", selected: "quick brown fox", before: "Before text. The ", after: " jumps over the lazy dog." },
    }))),
  {
    id: "coding/question-anchor", via: "agent", sites: [["coding/src/coding-question.ts", "client.publish({ kind: 9, content,"]],
    inputs: async () => [(await codingQuestion())[0]],
  },
  {
    id: "coding/question-receipt", via: "agent", sites: [["coding/src/coding-question.ts", "client.publish({ kind: ARTIFACT_KIND,"]],
    inputs: async () => [(await codingQuestion())[1]],
  },
  {
    id: "coding/plan", via: "agent", sites: [["coding/src/plan.ts", "client.publish({ kind: 9, content,"]],
    inputs: async () => [(await codingPlan())[0]],
  },
  {
    id: "coding/plan-edit", via: "agent", sites: [["coding/src/plan.ts", "client.publish({ kind: 40003, content,"]],
    inputs: async () => [(await codingPlan())[1]],
  },
  {
    id: "coding/prompt-answer", sites: [["coding/src/questions-buzz.ts", "outbox.send({ kind: ARTIFACT_KIND, content, tags: buildArtifactUpdateTags(head) })"]],
    inputs: async () => {
      const coding = await plugin("coding");
      const prompt = { version: 1, kind: "question", state: "open", questions: [{ id: "db", header: "Database", question: "Which database should the service use?",
        options: [{ label: "Postgres" }, { label: "SQLite" }] }] };
      const create = { id: hex(0x10), pubkey: AGENT, created_at: NOW - 60, kind: 45010, sig: "", content: JSON.stringify(prompt),
        tags: [["ar", "1"], ["d", "00000000-0000-4000-8000-000000000001"], ["h", CHANNEL], ["type", "buzz.agent_prompt"], ["op", "create"], ["title", "Question"], ["root", hex(1)]] };
      const content = coding.buildAnsweredContent(coding.parseAgentPrompt(create.content, AGENT), { db: ["Postgres"] }, ME);
      const outbox = capturingOutbox();
      await coding.publishPromptArtifact({ viewer: ME, outbox }, coding.parseArtifactRevision(create), content, 1000);
      return outbox.sent;
    },
  },
  {
    // The owner's answer to a version 2 question and the owner's Decline, from the example records of the format.
    id: "coding/question-record-answer", sites: [["coding/src/questions-buzz.ts", "outbox.send({ kind: ARTIFACT_KIND, content, tags: buildArtifactUpdateTags(head) })"]],
    inputs: async () => {
      const [coding, records] = await Promise.all([plugin("coding"), source("coding/src/question-record.ts")]);
      const outbox = capturingOutbox();
      for (const name of ["form-values", "link-declined"]) {
        const example = JSON.parse(read(`coding/test/fixtures/question-records/${name}.json`));
        const { creation } = example.saved;
        const record = records.parseQuestionRecord(creation.content, creation.pubkey);
        const content = example.expected.answer ? records.buildRecordAnswer(record, example.expected.answer) : records.buildRecordDecline(record);
        assert.equal(content, example.history.head.content, `${name}: the content the example record has`);
        await coding.publishPromptArtifact({ viewer: record.owner, outbox }, coding.parseArtifactRevision(creation), content, 1000);
      }
      return outbox.sent;
    },
  },
  atSite("coding/evidence-reply", "coding/src/evidence-views.ts", "session.messages.reply(channelId, root, content, mentions, [], row.id, [], {}, item.url)",
    () => ({ channelId: CHANNEL, root: hex(1), content: "[0:05] The button overlaps the label.", mentions: [OTHER], row: { id: hex(3) }, item: { url: "https://media.example.com/capture.webm" } })),
  ...["session.messages.reply(message.channelId, root, content, recipients, [], message.id)", "session.messages.reply(message.channelId, root, content, recipients)"]
    .map((snippet, index) => atSite(`coding/choice-reply-${index + 1}`, "coding/src/legacy-choice.ts", snippet, using(() => plugin("coding"), (coding) => () => {
      const prompt = coding.parseChoice(coding.choiceContent({ id: "00000000-0000-4000-8000-000000000002", kind: "question", title: "Pick one", multiple: false, allowOther: false,
        options: [{ id: "option1", label: "Red" }, { id: "option2", label: "Blue" }] }));
      return { message: { channelId: CHANNEL, id: hex(4) }, root: hex(1), content: coding.choiceResponse(prompt, ["option2"], ""), recipients: [AGENT] };
    }))),
  atSite("enrich/lookup", "enrich/src/team-sync.ts", "outbox.send(lookupEvent(entry, via))",
    using(() => enrichEntries(), ({ enrich, entry }) => ({ outbox }) => ({ outbox, lookupEvent: enrich.lookupEvent, entry, via: "page" }))),
  atSite("enrich/lookups-index", "enrich/src/team-sync.ts", "outbox.send(index)",
    using(() => enrichEntries(), ({ enrich, entry }) => ({ outbox }) => ({ outbox, index: enrich.indexEvent([entry]) }))),
  atSite("enrich/company-lookup", "enrich/src/team-sync.ts", "outbox.send(input)",
    using(() => enrichEntries(), ({ enrich, companyEntry }) => ({ outbox }) => ({ outbox, input: enrich.companyLookupEvent(companyEntry, "page") }))),
  atSite("hub/setup-report", "hub/src/readiness-view.ts", "session?.messages.send(channel, text)", using(() => plugin("hub"), (hub) => () => ({
    channel: CHANNEL,
    text: hub.setupReportText({ host: "relay.example.test", viewer: ME, rows: hub.validateCatalog(hub.CATALOG), statuses: Object.fromEntries(hub.CATALOG.map((c) => [c.id, "installed"])),
      details: {}, checker: { status: "fresh", checkedAt: Date.now() }, generatedAt: new Date().toISOString(), extra: [] }),
  }))),
  atSite("linear/agent-message", "linear/src/agent-panel.ts",
    "ctx.conversation.publish(session, { channelId, text, recipients: [agent.pubkey], references: [], attachments: [], picks: {} })",
    ({ conversation }) => ({ ctx: { conversation }, channelId: CHANNEL, text: "Look at ENG-42 and propose a fix.", agent: { pubkey: AGENT } })),
  atSite("review/open", "review/src/channel-tools.ts", "session.outbox.send(input)", using(() => plugin("review"), (review) => () => ({
    input: review.reviewOpenInput({ viewer: ME, channelId: CHANNEL, repoAddress: `30617:${AGENT}:repository`, subject: "Fix the parser", body: "Handles empty input.",
      commit: "d".repeat(40), mergeBase: "e".repeat(40), branchName: "feature/parser", cloneUrls: ["https://git.example.com/tools.git"], reviewers: [OTHER] }),
  }))),
  atSite("review/provider-link", "review/src/channel-tools.ts", 'writableOutbox(session).send({ kind: 9, tags: [["h",channel],["t",marker]], content: item.url })',
    () => ({ writableOutbox: (session) => session.outbox, channel: CHANNEL, marker: `review-link-${hex(5)}`, item: { url: "https://gitlab.example.com/team/tools/-/merge_requests/7" } })),
  atSite("review/thread", "review/src/thread.ts", "session.outbox.send(input)", using(() => plugin("review"), (review) => () => ({
    input: review.reviewThreadInput({ ...review.reviewModel(reviewRoot()), channelId: CHANNEL }, OTHER),
  }))),
  // Each without and with the review's Buzz conversation (its root and reply tags).
  ...[
    ["review/comment", (review, model) => review.reviewEventInput(model, ME, { content: "[Blocking] Check the empty case" })],
    ["review/verdict", (review, model) => review.reviewEventInput(model, ME, { content: "Looks right.", decision: "approval", diffIdentity: { diffHash: "f".repeat(64) } })],
    ["review/reviewer-request", (review, model) => review.reviewRequestInput(model, OTHER, [ME])],
    ["review/merge-request", (review, model) => review.mergeRequestInput(model, OTHER)],
  ].flatMap(([id, build]) => [undefined, hex(0xc0)].map((conversation) => atSite(`${id}${conversation ? "-in-conversation" : ""}`, "review/src/workspace.ts",
    "session.outbox.send(input)", using(() => plugin("review"), (review) => () => ({ input: build(review, review.reviewModel(reviewRoot(conversation))) }))))),
  atSite("review/bundle-verdict", "review/src/workspace.ts", "session.outbox.send(input)", using(() => plugin("review"), (review) => () => {
    const first = review.reviewModel(reviewRoot());
    const second = review.reviewModel({ ...reviewRoot(), id: hex(0x1619) });
    return { input: review.bundleVerdictInput({ id: hex(0xb0), repository: first.repoAddress }, [first, second], ME, "bundle-approval", "Both look right.") };
  })),
  // visualFeedbackInput is not exported from plugin.js: built by its source. In a review's thread it is sent as built;
  // starting the thread, workspace.ts first adds the parent's root and reply tags (its own text, run here).
  ...[false, true].map((newThread) => atSite(`review/visual-feedback${newThread ? "-new-thread" : ""}`, "review/src/workspace.ts", "session.outbox.send(input)",
    using(() => source("review/src/visual-review/feedback.ts"), (feedback) => async () => {
      const commit = "d".repeat(40);
      const context = {
        review: { id: hex(0x1618), commit, channelId: CHANNEL, repoAddress: `30617:${AGENT}:repository` }, run: { id: hex(0xd0), commit },
        document: { change: { commit, diffIdentity: null, issue: null, mr: null, jjChange: null }, verdict: null, summary: "", rejection: null, blockedStages: [], shots: [], skippedShots: 0 },
        actors: new Set([ME]),
      };
      const input = feedback.visualFeedbackInput(context, ME, "submit", { ...feedback.emptyVisualFeedback(), verdict: "comment", summary: "The header wraps." });
      if (newThread) await callSite("review/src/workspace.ts", 'input.tags.push(["e", parent, "", "root"], ["e", parent, "", "reply"])', { input, parent: hex(0xc1) });
      return { input };
    }))),
  // standupText is not exported from plugin.js: built by its source.
  atSite("standups/check-in", "standups/src/apply.ts", "session.messages.send(dailyId, content, [...mentions])", using(() => source("standups/src/sections.ts"), ({ standupText }) => () => ({
    dailyId: CHANNEL, mentions: new Set([OTHER]), content: standupText(["Shipped the parser fix.", "Review the outbox check.", "None."], false),
  }))),
  atSite("standups/check-in-edit", "standups/src/apply.ts", "session.messages.edit(target.id, content, target.id)", using(() => source("standups/src/sections.ts"), ({ standupText }) => () => ({
    target: { id: hex(6) }, content: standupText(["Shipped the parser fix.", "Review the outbox check.", "Nothing blocks me."], false),
  })), (id) => (id === hex(6) ? { id, kind: 9, tags: [["h", CHANNEL]] } : undefined)),
];

/**
 * The sends Buzz refuses today, with the rule that refuses each, the rule sets (RULE_SETS) that refuse it, and why
 * that is tolerated until it is fixed. A refused send not listed here fails the test, and so does a listed one that a
 * listed rule set no longer refuses, or that one not listed does: the table only shrinks.
 * Every refusal below began with validation.rs (Buzz commit 143ea39a3: v1.0.15-preview.11, stable desktop-v1.0.16).
 * Buzz 1.0.12 to 1.0.15 signs them all; nothing we send is refused only by an older Buzz.
 */
const CHECKED = ["checked", "checked, thread titles"];
const KNOWN_REFUSED = [
  { send: "enrich/lookup", rule: "valid_status", refusedBy: CHECKED, why: "Enrich Layer dismisses its failed shares and stops sharing in a community after one refusal (enrich/src/team-sync.ts watchShare, clearFailedShares, TEAM_SHARE_REFUSED_STORAGE), so they do not pile up." },
  { send: "enrich/lookups-index", rule: "valid_status", refusedBy: CHECKED, why: "As enrich/lookup: sent with it, and stopped by the same refusal." },
  { send: "enrich/company-lookup", rule: "valid_status", refusedBy: CHECKED, why: "As enrich/lookup: sharing stops after a refusal." },
  ...["review/thread", "review/comment", "review/comment-in-conversation", "review/verdict", "review/verdict-in-conversation", "review/reviewer-request",
    "review/reviewer-request-in-conversation", "review/merge-request", "review/merge-request-in-conversation", "review/bundle-verdict", "review/visual-feedback",
    "review/visual-feedback-new-thread"].map((send) => ({
    send, rule: "valid_message_template", refusedBy: CHECKED,
    why: "Each is a person's click in Reviews; the refused message shows as failed in the channel with Retry and Dismiss, so it does not pile up unseen.",
  })),
];

const inputsOf = new Map();
const built = (send) => {
  if (!inputsOf.has(send.id)) inputsOf.set(send.id, Promise.resolve(send.inputs()));
  return inputsOf.get(send.id);
};

test("every send path builds at least one event", async () => {
  assert.equal(new Set(SENDS.map((send) => send.id)).size, SENDS.length, "send ids are unique");
  for (const send of SENDS) {
    const inputs = await built(send);
    assert.ok(inputs.length > 0, `${send.id}: built no event`);
  }
});

for (const { tag, rules } of BUZZ_VALIDATION) {
  test(`Buzz ${tag} (${rules}) signs every send but the known refused ones`, async () => {
    const problems = [];
    for (const send of SENDS) {
      const listed = KNOWN_REFUSED.find((entry) => entry.send === send.id);
      const known = listed?.refusedBy.includes(rules) ? listed : undefined;
      for (const input of await built(send)) {
        const result = checkSend(tag, input, { via: send.via ?? "outbox" });
        const what = `${send.id} (kind ${input.kind}, tags ${JSON.stringify(input.tags.map((t) => t[0] === "e" ? t : t[0]))})`;
        if (!result.ok && !known) problems.push(`${what}: refused by ${result.rule} ("${result.error}"). Fix the send, or list it in KNOWN_REFUSED with why it is tolerated.`);
        if (result.ok && known) problems.push(`${what}: Buzz ${tag} now signs it. Take "${rules}" out of its refusedBy in KNOWN_REFUSED.`);
        if (!result.ok && known && !result.rule.includes(known.rule)) problems.push(`${what}: refused by ${result.rule}, but KNOWN_REFUSED names ${known.rule}.`);
      }
    }
    assert.deepEqual(problems, []);
  });
}

test("KNOWN_REFUSED names only sends in SENDS, each once", () => {
  for (const entry of KNOWN_REFUSED) assert.ok(SENDS.some((send) => send.id === entry.send), `${entry.send} is not a send path`);
  assert.equal(new Set(KNOWN_REFUSED.map((entry) => entry.send)).size, KNOWN_REFUSED.length);
  for (const entry of KNOWN_REFUSED) assert.ok(entry.refusedBy.length && entry.refusedBy.every((rules) => RULE_SETS.includes(rules)), `${entry.send}: refusedBy`);
  for (const rules of RULE_SETS) assert.ok(BUZZ_VALIDATION.some((entry) => entry.rules === rules), `no tag checks rule set "${rules}"`);
});

// The port's own rules, on events written here to pin what Buzz's source says.
test("the port refuses what validation.rs refuses", () => {
  for (const { tag } of BUZZ_VALIDATION.filter((entry) => entry.rules !== "unchecked")) {
    const ok = (input, via) => checkSend(tag, input, { via }).ok;
    const h = ["h", CHANNEL];
    assert.equal(ok({ kind: 9, content: "hi", tags: [h] }), true);
    assert.equal(ok({ kind: 9, content: "hi", tags: [h, ["e", hex(1), "", "reply"]] }), true);
    assert.equal(ok({ kind: 9, content: "hi", tags: [h, ["e", hex(1), "", "root"], ["e", hex(2), "", "reply"]] }), true);
    assert.equal(ok({ kind: 9, content: "hi", tags: [h, ["e", hex(1), "", "root"], ["e", hex(1), "", "reply"]] }), false, "root = reply");
    assert.equal(ok({ kind: 9, content: "hi", tags: [h, ["e", hex(1), "", "review"]] }), false, "a marker other than reply");
    assert.equal(ok({ kind: 9, content: "hi", tags: [h, h] }), false, "two h tags");
    assert.equal(ok({ kind: 9, content: "hi", tags: [] }), false, "no h tag");
    assert.equal(ok({ kind: 9, content: " ", tags: [h] }), false, "empty");
    assert.equal(ok({ kind: 40003, content: "hi", tags: [h, ["e", hex(1)], ["t", "x"]] }), false, "a t tag on an edit");
    // A status from the outbox always carries the outbox's client-id tag, which valid_status refuses.
    assert.equal(ok({ kind: 30315, content: "Out today", tags: [["d", "general"]] }, "agent"), true);
    assert.equal(ok({ kind: 30315, content: "Out today", tags: [["d", "general"]] }), false, "client-id on a status");
    assert.equal(ok({ kind: 30315, content: "{}", tags: [["d", "enrichlayer.x"]] }, "agent"), false, "d not general");
    assert.equal(ok({ kind: 30315, content: "a\nb", tags: [["d", "general"]] }, "agent"), false, "newline");
    assert.equal(ok({ kind: 45010, content: "x".repeat(40_000), tags: [] }), false, "over the outbox's 32 KiB");
    assert.equal(ok({ kind: 1078, content: "x", tags: [] }, "agent"), false, "unknown to Buzz");
    assert.equal(checkSend(tag, { kind: 1078, content: "x", tags: [] }, { via: "agent" }).rule, "unknown to Buzz");
    assert.equal(checkSend(tag, { kind: 1078, content: "x", tags: [] }).rule, "outbox.ts send", "the outbox does not write kind 1078");
  }
  // NIP-TT thread titles on an edit: from v1.0.16-preview.13 (RULE_SETS).
  const titled = { kind: 40003, content: "hi", tags: [["h", CHANNEL], ["e", hex(1)], ["thread-title", "1"]] };
  assert.equal(checkSend("v1.0.17", titled).ok, false);
  assert.equal(checkSend("v1.0.19", titled).ok, true);
});

test("before validation.rs, Buzz signed 9, 40003 and 30315 unchecked", () => {
  const ok = (input, via) => checkSend("desktop-v1.0.12", input, { via }).ok;
  assert.equal(ok({ kind: 9, content: "hi", tags: [["e", hex(1), "", "review"]] }), true);
  assert.equal(ok({ kind: 30315, content: "{}", tags: [["d", "enrichlayer.x"]] }), true);
  assert.equal(ok({ kind: 9, content: " ", tags: [["h", CHANNEL]] }), false, "the outbox still refuses an empty message");
  assert.equal(ok({ kind: 45010, content: "x".repeat(40_000), tags: [] }), false, "and an input over 32 KiB");
  assert.equal(checkSend("desktop-v1.0.12", { kind: 1078, content: "x", tags: [] }, { via: "agent" }).rule, "unknown to Buzz");
});

// A send call anywhere in a plugin's src/ (not its copy of the standard) must be a site in SENDS.
const SEND_CALL = /\b(?:outbox|writableOutbox\([^()]*\))\??\.send(?:Waiting)?\s*\(|\bmessages\??\.(?:send|reply|edit)\s*\(|\bconversation\??\.publish\s*\(|\bclient\??\.publish(?:Checked)?\s*\(/;

test("every send call in the plugins' src/ is a send path in SENDS", () => {
  const covered = new Map();
  for (const send of SENDS) {
    for (const [file, snippet] of send.sites) {
      const text = read(file);
      const at = text.indexOf(snippet);
      assert.ok(at >= 0, `${send.id}: ${file} has no ${JSON.stringify(snippet)}`);
      const first = text.slice(0, at).split("\n").length;
      const lines = covered.get(file) ?? new Set();
      for (let line = first; line <= first + snippet.split("\n").length - 1; line++) lines.add(line);
      covered.set(file, lines);
    }
  }
  const missing = [];
  for (const folder of readdirSync(root)) {
    if (!existsSync(`${root}${folder}/src`)) continue;
    for (const path of readdirSync(`${root}${folder}/src`, { recursive: true }).map(String)) {
      if (!/\.tsx?$/.test(path) || path.startsWith("standard/")) continue;
      const file = `${folder}/src/${path}`;
      read(file).split("\n").forEach((line, index) => {
        if (/^\s*(?:\/\/|\*|\/\*)/.test(line) || !SEND_CALL.test(line)) return;
        if (!covered.get(file)?.has(index + 1)) missing.push(`${file}:${index + 1}: ${line.trim()}`);
      });
    }
  }
  assert.deepEqual(missing, [], "A send call no SENDS entry covers: add it to SENDS in test/send-contract.test.mjs, built by the plugin's own code.");
});

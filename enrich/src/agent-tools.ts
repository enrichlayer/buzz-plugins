// ---------------------------------------------------------------------------------------------------------------
// The agent's tools: enrich_contact and enrich_company, with their instructions and the owner's confirmation.

import type { CompanyLookupResult, IdentifierFields, LookupResult, PersonEntry, Sourced } from "./types";
import type { HostAgents, ToolClient } from "./standard/host";
import type { CompanyLookups } from "./company-lookups";
import type { PersonLookups } from "./person-lookups";
import type { Runtime } from "./runtime";
import type { TeamSync } from "./team-sync";
import { ACCOUNT_PROBLEMS, ERROR_STATES, companyErrorState, errorKind } from "./api";
import { companyEntryKey } from "./company-history";
import { agentCompany } from "./company-profile";
import { noCompanyFound } from "./company-lookups";
import { ALL_SECTIONS, CONFIRM_TIMEOUT_MS } from "./constants";
import { isNotices } from "./standard/host";
import { parseCompanyQuery, parseIdentifier } from "./identifiers";
import { fieldOf, isObject } from "./standard/json";
import { agentProfile, dayOf } from "./profile";
import { readAskAgent, readKey, readTeamSharing } from "./settings";

/** How the owner's confirmation of an agent lookup ended: a choice, a failure to show it, or none in time. */
type ConfirmOutcome =
  | { ended: "timeout" | "cancelled" | "stopped"; choice?: undefined; error?: undefined }
  | { choice: string | undefined; ended?: undefined; error?: undefined }
  | { error: unknown; ended?: undefined; choice?: undefined };

const NO_KEY = "Enrich Layer: the owner has not added an Enrich Layer API key. They can add it on the Enrich Layer page. Nothing was looked up.";

export function registerAgentTools(rt: Runtime, sync: TeamSync, people: PersonLookups, companyLookups: CompanyLookups) {
  const { ctx, activation, companyHistory, storage } = rt;

  /**
   * What the agent says about where a result came from: "From Dana's lookup on Dec 4, 2026; no new Enrich Layer
   * request". `lookedUpAt` is when the owner's own copy was looked up.
   */
  function agentSource(result: Sourced<Readonly<{ private?: boolean }>>, lookedUpAt: number) {
    const none = "; no new Enrich Layer request";
    if (result.source === "history") return `From the owner's Enrich Layer history (looked up ${dayOf(lookedUpAt)})${none}`;
    if (result.source === "team") {
      const name = sync.personName(result.by.pubkey, rt.relaySession()?.viewer);
      return `From ${name === "You" ? "the owner's own" : `${name}'s`} lookup on ${dayOf(result.by.at)}, shared in their Buzz community${none}`;
    }
    return `Enrich Layer, a new lookup; ${savedText(result.entry)}`;
  }
  const personSource = (result: LookupResult) => agentSource(result, result.entry.at);
  const companySource = (result: CompanyLookupResult) => agentSource(result, result.entry.profileAt ?? result.entry.at);
  function savedText(entry: Readonly<{ private?: boolean }>) {
    if (!readTeamSharing(storage)) return "saved to the owner's history only (team sharing is off)";
    return entry.private ? "saved to the owner's history only, private (not shared with their Buzz community)" : "saved to the owner's history and shared with their Buzz community";
  }

  /**
   * Asks the person with Buzz's notice before the agent spends credits. Resolves to true for "Look up"; otherwise to
   * the reason nothing was looked up, for the agent to pass on. "Look up" is the only yes: Cancel, dismissing it, a
   * two-minute wait, the call being cancelled or the plugin being turned off all refuse, and a late "Look up" does
   * nothing.
   */
  async function confirmAgentLookup(client: ToolClient | undefined, identifier: IdentifierFields, refresh: boolean): Promise<true | string> {
    const howToSkip = "The owner can look this person up on the Enrich Layer page, or turn off \"Ask before my agent looks someone up\" in Enrich Layer's Settings.";
    let notices: unknown;
    try { notices = ctx.reflect?.get?.("notices"); } catch { notices = undefined; }
    if (!isNotices(notices)) return `This Buzz cannot ask the owner to confirm a lookup, so nothing was looked up. ${howToSkip}`;
    client?.signal?.throwIfAborted?.();
    if (activation.signal.aborted) return "Enrich Layer was turned off or updated. Nothing was looked up.";
    const content = {
      title: `Look up ${identifier.label} with Enrich Layer?`,
      description: `Your agent asked${refresh ? " for fresh data" : ""}. This uses credits from your Enrich Layer account.`,
      actions: [{ id: "cancel", label: "Cancel" }, { id: "lookup", label: "Look up", prominent: true }],
    };
    const dismiss = new AbortController();
    let decide: (outcome: ConfirmOutcome) => void;
    const decided = new Promise<ConfirmOutcome>((resolve) => { decide = resolve; });
    const timer = setTimeout(() => decide({ ended: "timeout" }), CONFIRM_TIMEOUT_MS);
    const cancelled = () => decide({ ended: "cancelled" });
    const stopped = () => decide({ ended: "stopped" });
    client?.signal?.addEventListener?.("abort", cancelled, { once: true });
    activation.signal.addEventListener("abort", stopped, { once: true });
    Promise.resolve().then(() => notices.show(content, { signal: dismiss.signal })).then((choice) => decide({ choice }), (error) => decide({ error }));
    let outcome: ConfirmOutcome;
    try {
      outcome = await decided;
    } finally {
      clearTimeout(timer);
      client?.signal?.removeEventListener?.("abort", cancelled);
      activation.signal.removeEventListener("abort", stopped);
      dismiss.abort(); // closes the notice if it is still open
    }
    client?.signal?.throwIfAborted?.();
    if (outcome.ended === "stopped") return "Enrich Layer was turned off or updated before the owner answered. Nothing was looked up.";
    if (outcome.ended === "timeout") return `The owner did not answer within two minutes, so nothing was looked up. ${howToSkip}`;
    if (outcome.error || outcome.choice !== "lookup") return "The owner did not allow this lookup (Cancel or dismissed). Nothing was looked up. Do not ask again unless the owner asks.";
    return true;
  }

  const agents: HostAgents | undefined = ctx.agents;
  agents?.addInstructions?.({
    id: "enrich-tools",
    text: "When the owner asks to enrich or look up a contact by profile URL or email address " +
      "(for example \"enrich this contact jane@acme.com\"), call enrich_contact with that identifier exactly as given. " +
      "It answers from the owner's history or a teammate's earlier lookup when there is one; tell the owner where the result came from (its `source`). " +
      "If it returns status \"needs-confirmation\", nothing was looked up: tell the owner its `message` and do not call it again for that person unless the owner asks. " +
      "Pass refresh: true only when the owner explicitly asks for fresh or updated data about that person. " +
      "Pass private: true when the owner asks to look someone up privately or without sharing it with the team. " +
      "Do not look up people the owner did not name. " +
      "enrich_contact returns the person's full profile. Unless the owner asks for something narrower, answer with a full summary: " +
      "current role, company and location; career history with companies, titles and dates; education; skills and career insight; " +
      "contact details (emails with their type, phone numbers, social links) when present; and notable recent activity. " +
      "Answer follow-up questions about the same person from the profile already returned in this conversation, without calling enrich_contact again. " +
      "When the owner asks to enrich or look up a company by name or website, call enrich_company; pass full: true when they want its full profile " +
      "(a website with one matching company gets it by default) and summarize what it does, its size and growth, offices, funding and notable companies around it.",
  });
  ctx.agents?.addTool?.({
    name: "enrich_contact",
    description: "Enrich Layer: look up one person by profile URL or email address. " +
      "Returns the full profile (experience, education, skills and career insight, contact details, certifications, " +
      "accomplishments, languages, developer profile, the newest 20 posts and the rest), and `source`: where the result came from. It checks the owner's " +
      "history first, then the lookups their Buzz community shared, and answers from those with no Enrich Layer request; only " +
      "someone nobody has looked up is requested from Enrich Layer, saved to the owner's history and, unless the owner turned off team sharing, shared with the community. " +
      "Unless the owner turned off \"Ask before my agent looks someone up\", a new Enrich Layer request first asks the owner in Buzz; if they do not allow it the tool returns " +
      "{ status: \"needs-confirmation\", message } and nothing was looked up. " +
      "With refresh: true it always asks Enrich Layer for freshly fetched data (use only when the owner asks for fresh or updated data). " +
      "With private: true a new lookup is saved to the owner's history only and not shared with the community (use when the owner asks for a private lookup). " +
      "Contact details and posts are never shared with the community: a teammate's lookup comes without them (see `note`).",
    inputSchema: {
      type: "object",
      properties: {
        identifier: { type: "string", description: "A profile URL (one whose path is /in/<name>) or an email address" },
        refresh: { type: "boolean", default: false, description: "Ask Enrich Layer for freshly fetched data instead of an earlier lookup. Only when the owner explicitly asks for fresh or updated data." },
        private: { type: "boolean", default: false, description: "Keep a new lookup off the team: saved to the owner's history only, not shared with their Buzz community. When the owner asks to look someone up privately or without sharing." },
      },
      required: ["identifier"],
      additionalProperties: false,
    },
    async call(client, _context, args) {
      const identifier = parseIdentifier(args?.identifier);
      if (identifier.error) throw new Error(`Enrich Layer: ${identifier.error}`);
      if (!readKey(storage)) throw new Error(NO_KEY);
      const isPrivate = args?.private === true;
      const answer = (result: Readonly<{ entry: PersonEntry; source?: LookupResult["source"] }>, source: string) => {
        const note = result.source === "team"
          ? "Contact details and recent posts are only in the copy of whoever looked this person up. If the owner wants them, call enrich_contact with refresh: true."
          : result.entry.activitiesTrimmed ? "Older posts were not kept in the owner's history. If the owner wants them, call enrich_contact with refresh: true." : undefined;
        const profile = agentProfile(result.entry.profile, identifier);
        return JSON.stringify({ ...(isObject(profile) ? profile : {}), source, ...(note ? { note } : {}) });
      };
      try {
        // Ask before my agent looks someone up: a profile already in the history (or a complete one the team shared)
        // answers without asking and without a new request; anything that would use credits asks the person first.
        if (readAskAgent(storage)) {
          if (args?.refresh !== true) {
            const ready = await people.earlierLookup(identifier).catch(() => null);
            if (ready && (ready.source === "history" || ready.entry.sections === ALL_SECTIONS)) return answer(ready, personSource(ready));
          }
          const allowed = await confirmAgentLookup(client, identifier, args?.refresh === true);
          if (allowed !== true) return JSON.stringify({ status: "needs-confirmation", identifier: identifier.label, message: allowed });
        }
        if (args?.refresh === true) {
          // As the panel's Refresh: a freshly fetched profile, saved and shared; a 409 answers with the copy already there.
          try {
            const entry = await people.enrich(identifier, { fresh: true, via: "agent", private: isPrivate });
            return answer({ entry }, `Enrich Layer, freshly fetched just now; ${savedText(entry)}`);
          } catch (error) {
            if (errorKind(error) !== "stale") throw error;
            const kept = await people.earlierLookup(identifier);
            if (!kept) throw error;
            return answer(kept, `No fresh copy available from Enrich Layer just now; this is ${personSource(kept).replace(/^From /, "from ").replace(/; no new Enrich Layer request$/, "")}`);
          }
        }
        const result = await people.lookup(identifier, { via: "agent", private: isPrivate });
        return answer(result, personSource(result));
      } catch (error) {
        const state = ERROR_STATES[errorKind(error)];
        const accountProblem = ACCOUNT_PROBLEMS.includes(errorKind(error));
        // A 409's own text suggests raising maxAgeSeconds, which the owner cannot do; our advice stands alone.
        // (Every account problem and stale have a state, so `state?.` only satisfies the types.)
        const reason = accountProblem ? `${state?.title}: ${fieldOf(error, "message")}`
          : errorKind(error) === "stale" ? `${state?.title}. ${state?.advice}`
            : `${state ? `${state.title}. ` : ""}${fieldOf(error, "message") ?? error}`;
        throw new Error(`Enrich Layer: ${reason}`, { cause: error });
      }
    },
  });

  ctx.agents?.addTool?.({
    name: "enrich_company",
    description: "Enrich Layer: find a company by name or website domain and, with full: true, get its full profile. " +
      "The search is free (Company Search) and returns up to 10 matches with name, website domain (and other domains), industry, employee count and location. " +
      "For a domain, only companies with that domain are returned, the exact match first; when none has it, companies is empty and " +
      "closestByName lists the companies with the site's name instead. " +
      "full (default: true when a website has exactly one matching company, else false) also returns `profile`, the first match's full company profile " +
      "(description, details, headcount and growth, offices, funding, acquisitions and exits, similar companies, the newest 20 posts and the rest) and `source`. " +
      "A profile already in the owner's history or shared by their Buzz community answers with no new Enrich Layer request. " +
      "With refresh: true the profile is freshly fetched (only when the owner asks for fresh or updated data); with private: true a new profile is not shared with the community.",
    inputSchema: {
      type: "object",
      properties: {
        query: { type: "string", description: "A company name (\"Acme\") or its website domain (\"acme.com\")" },
        full: { type: "boolean", description: "Also get the first match's full company profile. Default: true for a website with exactly one matching company." },
        refresh: { type: "boolean", default: false, description: "Ask Enrich Layer for a freshly fetched company profile. Only when the owner explicitly asks for fresh or updated data." },
        private: { type: "boolean", default: false, description: "Keep a new company profile off the team: saved to the owner's history only. When the owner asks for a private lookup." },
      },
      required: ["query"],
      additionalProperties: false,
    },
    async call(_client, _context, args) {
      const query = parseCompanyQuery(args?.query);
      if (query.error) throw new Error(`Enrich Layer: ${query.error}`);
      if (!readKey(storage)) throw new Error(NO_KEY);
      let found;
      try {
        found = await companyLookups.findCompanies(query, { save: Boolean(query.domain) });
      } catch (error) {
        throw new Error(`Enrich Layer: ${fieldOf(error, "message") ?? error}`);
      }
      const { companies, closestByName } = found;
      const list = companies.slice(0, 10).map(({ logoUrl: _logo, pageUrl: _page, ...company }) => company);
      if (closestByName) {
        return JSON.stringify({ query: query.label, companies: [], closestByName: list,
          message: `No company with the website ${query.domain} was found. closestByName lists companies named ${query.name}; none has that website.` });
      }
      const result = { query: query.label, companies: list, ...(list.length ? {} : { message: noCompanyFound(query) }) };
      const full = typeof args?.full === "boolean" ? args.full : Boolean(query.domain) && companies.length === 1;
      if (!full || !companies[0]) return JSON.stringify(result);
      const company = companies[0];
      if (!company.pageUrl) return JSON.stringify({ ...result, profileMessage: `Enrich Layer has no company page for ${company.name}, so no full profile is available; companies has its free summary.` });
      const answer = (looked: CompanyLookupResult, source: string) => JSON.stringify({ ...result, profile: agentCompany(looked.entry.profile, looked.entry.company), source,
        ...(looked.source === "team" ? { note: "The company's emails, phone numbers and posts are only in the copy of whoever looked it up. Call enrich_company with refresh: true if the owner wants them." } : {}) });
      try {
        const key = companyEntryKey(company);
        const isPrivate = args?.private === true;
        if (args?.refresh === true) {
          try {
            const entry = await companyLookups.enrichCompany(company, { fresh: true, via: "agent", private: isPrivate });
            return answer({ entry, source: "api" }, `Enrich Layer, freshly fetched just now; ${savedText(entry)}`);
          } catch (error) {
            const kept = errorKind(error) === "stale" ? companyHistory.get(key) : null;
            if (!kept?.profile) throw error;
            return answer({ entry: kept, source: "history" }, `No fresh copy available from Enrich Layer just now; this is the owner's earlier lookup (${dayOf(kept.profileAt ?? kept.at)})`);
          }
        }
        const looked = await companyLookups.lookupCompany(company, { via: "agent", private: isPrivate });
        return answer(looked, companySource(looked));
      } catch (error) {
        const state = companyErrorState(errorKind(error));
        const reason = ACCOUNT_PROBLEMS.includes(errorKind(error)) ? `${state.title}: ${fieldOf(error, "message")}` : `${state.title}. ${errorKind(error) === "stale" ? state.advice : fieldOf(error, "message") ?? error}`;
        throw new Error(`Enrich Layer: ${reason}`, { cause: error });
      }
    },
  });
}

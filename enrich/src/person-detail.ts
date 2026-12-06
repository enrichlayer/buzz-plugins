// ---------------------------------------------------------------------------------------------------------------
// A person's panel: their profile, or the lookup in flight or failed, with Refresh and where the profile came from.

import type { ReactNode } from "react";
import type { IdentifierFields, PendingLookup } from "./types";
import type { Controls } from "./controls";
import type { PersonLookups } from "./person-lookups";
import type { Runtime } from "./runtime";
import type { TeamSync } from "./team-sync";
import { ALL_SECTIONS } from "./constants";
import { NEW_TAB, NOTE_GAP, TRIMMED_POSTS_NOTE } from "./controls";
import { isFiniteNumber } from "./standard/json";
import { creditText, durationText, formatDay, profileSections, profileSummary, timeAgo } from "./profile";

export function createPersonDetail(rt: Runtime, sync: TeamSync, people: PersonLookups, controls: Controls) {
  const { h, React, teamProfiles } = rt;
  const { useEffect } = React;
  const { EmptyDetail, EnrichingLoader, RefreshButton, RetryButton, Section, StateNotice, detailHead, privateNotice, sharedNote, staleRefreshNotice } = controls;

  function Detail({ entryKey, starting = null, companyOffer = null }: { entryKey: string; starting?: IdentifierFields | null; companyOffer?: ReactNode }) {
    const entries = rt.useHistory();
    rt.useTeam();
    const apiKey = rt.useKey();
    const stored = entries.find((item) => item.key === entryKey);
    const shared = stored ? null : teamProfiles.get(entryKey) ?? null;
    const entry = (stored?.profile ? stored : null) ?? shared?.entry ?? null;
    // `starting`: the identifier of a lookup about to start (a link menu's), shown as looking until it has.
    const lookup: PendingLookup | undefined = people.lookupState(entryKey, stored) ?? (starting && !entry ? { identifier: starting, state: "loading" } : undefined);
    const identifier = entry ?? lookup?.identifier;
    // An own lookup from before every optional section was asked for: asked again once (any cached age) when opened,
    // behind the copy already shown.
    useEffect(() => {
      if (!stored?.profile || stored.sections === ALL_SECTIONS || !apiKey) return;
      people.upgradeInBackground(stored, { entry: stored, source: "history" });
    }, [entryKey, stored?.sections, Boolean(stored?.profile), apiKey]);
    if (!identifier) return h("div", { "data-el-enrich": "", className: "el-enrich-detail" }, h("p", { className: "el-enrich-note" }, "This lookup is no longer in your history."));
    const summary = entry ? profileSummary(entry.profile, entry) : null;
    const sections = entry ? profileSections(entry.profile) : [];
    const trimmedNote = entry?.activitiesTrimmed && !shared ? TRIMMED_POSTS_NOTE : "";
    // Manual only: asks Enrich Layer for a freshly fetched profile; a 409 keeps this one.
    const refresh = () => people.refresh(identifier);
    const staleRefresh = entry && lookup?.state === "error" && lookup.refresh && lookup.error.kind === "stale";
    // A failed ask for every section of a profile already shown is not news: the profile stays, quietly.
    const quietFailure = entry && lookup?.state === "error" && lookup.upgrade;
    return h("article", { "data-el-enrich": "", className: "el-enrich-detail", "aria-busy": lookup?.state === "loading" ? "true" : undefined },
      staleRefresh ? staleRefreshNotice()
        : lookup?.state === "error" && !quietFailure ? h(StateNotice, { error: lookup.error }) : null,
      lookup?.state === "loading" && !entry ? h(EnrichingLoader, { label: identifier.label }) : null,
      !entry && lookup?.state === "error" ? h("p", { className: "el-enrich-note" }, identifier.label) : null,
      !entry && lookup?.state === "error" ? h("div", { className: "el-enrich-row-actions" }, h(RetryButton, { what: identifier.label, apiKey, onRetry: () => people.retry(identifier) })) : null,
      entry ? null : companyOffer,
      entry && summary ? h("div", { className: "el-enrich-fade" },
        detailHead(summary.name, summary.avatar, [summary.headline ? h("p", null, summary.headline) : null,
          summary.currentCompanies.length ? h("p", { "data-current-companies": "" }, summary.currentCompanies.join(" · ")) : null,
          summary.location ? h("p", null, summary.location) : null],
        h(RefreshButton, { apiKey, disabled: !apiKey || lookup?.state === "loading", title: "Ask Enrich Layer for fresh data about this person", onRefresh: refresh })),
        h("p", { className: "el-enrich-links" },
          summary.links.map((link) => h("a", { key: link.label, href: link.url, ...NEW_TAB }, link.label)),
          h("span", { "data-source": shared ? "team" : "history" }, shared ? `${sync.sourceNote({ source: "team", by: shared })} · ${entry.label}` : `Looked up ${timeAgo(entry.at)} · ${entry.label}`),
          isFiniteNumber(entry.creditCost) ? h("span", null, creditText(entry.creditCost)) : null,
          isFiniteNumber(entry.durationMs) ? h("span", { "data-duration": "" }, durationText(entry.durationMs)) : null,
          lookup?.state === "loading" ? h("span", { role: "status" }, lookup.upgrade ? "Updating…" : "Refreshing…") : null),
        companyOffer,
        shared ? sharedNote("Contact details and recent posts are only on the original lookup; Refresh to fetch them.") : null,
        entry.private && !shared ? privateNotice(() => { people.shareLookup(entry.key); }) : null,
        formatDay(summary.experienceRestrictedOn) ? h("p", { className: "el-enrich-note", style: NOTE_GAP }, `This person has hidden their work history (recorded since ${formatDay(summary.experienceRestrictedOn)}).`) : null,
        sections.map((section) => h(Section, { key: section.title, section, note: section.title === "Recent activity" ? trimmedNote : "" })),
        trimmedNote && !sections.some((section) => section.title === "Recent activity")
          ? h(Section, { key: "Recent activity", section: { title: "Recent activity", items: [] }, note: trimmedNote }) : null,
        !sections.length && !trimmedNote ? h(EmptyDetail, { text: "No more profile data" }) : null,
        formatDay(summary.updatedAt) || formatDay(summary.activityAt) ? h("p", { className: "el-enrich-note el-enrich-footer", "data-updated": "" },
          [formatDay(summary.updatedAt) ? `Data from ${formatDay(summary.updatedAt)}` : "", formatDay(summary.activityAt) ? `last change noticed ${formatDay(summary.activityAt)}` : ""].filter(Boolean).join(" · ")) : null) : null);
  }

  return { Detail };
}

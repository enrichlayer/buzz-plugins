# Postmortem: EL Hub's refused status reports filled Buzz's outbox (2026-12-16)

Status: fix shipped to Stable (EL Hub 2.1.2). Team status reports still cannot be sent.

## Summary

EL Hub sends each person's Team status report as a Nostr event of kind 30315 with the tag `["d","enrichlayer.hub/status"]`
and a JSON payload (`hub/src/status-reporter.ts`, `hub/src/payload.ts`). The hidden-agents list uses the same kind
with d `enrichlayer.hub/not-people` (`hub/src/people.ts`).

Buzz desktop 1.0.16 validates kind 30315 as a NIP-38 user status and refuses EL Hub's report with "Status rejected".
Buzz keeps each failed send in its outbox until it is retried or dismissed. A report has no message row, so nobody
could dismiss it. EL Hub kept sending a new report on every status change and every hour, because none succeeded.

Buzz refuses every send once 256 operations are outstanding. On Dec 16 one teammate reached that limit and could not
send or edit messages.

## Impact

- One teammate (Charles, Buzz 1.0.20-preview.5) could not send or edit messages on Dec 16. His outbox held 275
  outstanding entries, 254 of them EL Hub reports (252 failed with "Status rejected", 2 unknown), dating from Dec 4 to
  Dec 16.
- Everyone on Buzz 1.0.16 or later stopped reporting. Their Team status rows froze at their last successful report
  ("5-7 days ago"). Teammates on older Buzz (for example 1.0.12) still reported.
- Other teammates' outbox counts: unknown. Anyone on Buzz 1.0.16 or later with EL Hub running was adding about one
  entry per hour and would reach the limit in time.
- How long Team status was wrong before anyone noticed: unknown beyond the "5-7 days ago" rows.

## Timeline (UTC where known)

| When | What |
| --- | --- |
| Dec 4 | Oldest EL Hub report in Charles's outbox. Why it dates before Buzz 1.0.16's commit: unknown. |
| Dec 9 | Buzz commit 143ea39a3, "fix(relay): align desktop event signing validation with broker". It is in Buzz 1.0.16 (release date: unknown). Kind 30315 is now validated as a NIP-38 user status. |
| Up to Dec 16 | Reports from Buzz >= 1.0.16 are refused. Team status rows freeze. This is read as "people are not updating". |
| Dec 12 | EL Hub 2.0.0 is held for each person's approval (host access change). |
| Dec 16 | Charles cannot send or edit messages: 275 outstanding entries, Buzz refuses with "Too many outstanding operations; resolve a pending operation". |
| Dec 16 | EL Hub 2.1.2 on `development` (241c856). On Charles's Mac on Bleeding edge, outstanding entries drop from 275 to 23. |
| Dec 16 | First push of the fix to `main` (976ee42) lacks the rebuilt `hub/plugin.js`. CI `build:check` fails. Nothing is published. |
| Dec 16 | Fix lands on `main` (ce3bf6a). The `managed-policy` sign job fails 4 times with "The job was not acquired by Runner"; each needs a manual re-run. |
| Dec 16 16:34 | Stable policy with EL Hub 2.1.2 is published. |
| Dec 16 | Check on Charles's Mac: on Stable with 2.1.1 the entries grew again by about one per hour; 2.1.2 from Stable cleared them again (27 total, 2 reports). |

## Root cause

Buzz desktop 1.0.16 (`src-tauri/src/relay/validation.rs`, `valid_status`) accepts kind 30315 only as a NIP-38 user
status: d tag `general`, short text, at most 3 tags. EL Hub's report uses a different d tag and a JSON payload, so it
is refused with "Status rejected".

Two things turned a refused report into a blocked client:

- Buzz keeps every failed send in its outbox (IndexedDB `buzz-outbox-v2`) until it is retried or dismissed. Reports
  have no message row, so Buzz showed no way to dismiss them.
- Buzz refuses every send once 256 operations are outstanding (`src/features/relay/outbox.ts`, `MAX_PENDING = 256`).
  EL Hub sent a new report on every status change and every hour (`REMINDER_CHECK_MS`), because no report ever
  succeeded.

## Why it was not caught

- EL Hub's tests used fake outboxes that accept everything.
- Nobody checked Buzz 1.0.16's new validation against the event kinds our plugins send when it shipped.
- Failed background sends were invisible: no plugin or Buzz screen showed them.
- Frozen Team status rows looked like people not updating.

## Fix

EL Hub 2.1.2 (`development` 241c856, `main` ce3bf6a, Stable policy published Dec 16 16:34 UTC):

- `clearStaleReports` (`hub/src/report.ts`) dismisses EL Hub's own settled failed, unknown and refused reports before
  each report and after a failed one.
- `confirmSend` marks refusals.
- After a refusal, that EL Hub version sends no more reports in that community (localStorage
  `enrichlayer.hub:report-refused.v1`).

Verified on Charles's Mac only (see Timeline). Not verified on Linux or Windows.

Shipping problems on the day:

- The first push to `main` (976ee42) committed the source without the rebuilt `hub/plugin.js`. It was committed before
  the final rebuild; local checks passed on the working tree, not on the commit. CI `build:check` caught it.
- The `managed-policy` sign job (`runs-on: macos-15`) failed 4 times with "The job was not acquired by Runner".

## Who the fix reaches and who must act

- **macOS on Buzz >= 1.0.14 with EL Hub >= 2.0.0:** silent update within about 5 minutes. No action.
- **Linux and Windows:** must press Update on EL Hub.
- **EL Hub < 2.0.0 (held for approval since Dec 12):** must approve the held update first.
- **Buzz < 1.0.16:** not affected; their reports still succeed.
- Team status reports from Buzz >= 1.0.16 still fail (now once per EL Hub version, then stop). Rows stay stale.

## Prevention

| Item | Owner | Status |
| --- | --- | --- |
| Send Team status through a transport Buzz accepts (research suggests kind 9 messages in a dedicated channel). | unknown | Open |
| Rule: every event kind a plugin sends must pass Buzz's desktop validation and relay at the Buzz versions the team runs. | AGENTS.md | Added |
| Rule: a plugin dismisses its own settled failed sends and stops resending what the relay refused. | AGENTS.md | Added (EL Hub 2.1.2 does this) |
| Rule: background sends are capped and backed off. | AGENTS.md | Added |
| Rule: check the Linux and Windows path for any fix meant to reach everyone. | AGENTS.md | Added |
| Tests use an outbox that can refuse and that enforces Buzz's limit, not one that accepts everything. | unknown | Open |
| Warn when Buzz's outbox nears its limit. | unknown | Open |
| Check `build:check` on the commit, not the working tree, before pushing to `main`. | unknown | Open |
| Make the `managed-policy` sign job reliable or retry when no runner is acquired. | unknown | Open |
| Reach Linux/Windows teammates and those holding EL Hub < 2.0.0 so they update. | unknown | Open |

---
name: buzz-plugins-postmortem
description: Postmortem workflow for Enrich Layer Buzz plugins (enrichlayer/buzz-plugins). Use after an incident where a team plugin broke something for teammates (blocked sends, lost data, wrong status, a stuck update), or after a near miss, to gather evidence, find the root cause in Buzz's source, check who the fix reaches, and write docs/postmortems/<date>-<slug>.md.
---

# Buzz Plugins Postmortem

Example: [docs/postmortems/2026-12-16-status-reports-filled-outbox.md](../../../docs/postmortems/2026-12-16-status-reports-filled-outbox.md).

## Standing rule

A fix must work on every teammate's machine with no agent present. A fix that only works because someone ran
commands on one Mac (cleared a database, edited localStorage, re-ran a job) is not a fix. It can be a stopgap for that
one person; say so in the document and keep the real fix open.

Write only what the evidence shows. Mark everything else `unknown`.

## 1. Gather evidence

Collect before anything is cleaned up. Note the time and source of each fact.

**Buzz's outbox (macOS), read-only.** Buzz keeps failed sends in IndexedDB `buzz-outbox-v2`. Never open the live file;
copy it first:

```sh
mkdir -p /tmp/pm-outbox && cd /tmp/pm-outbox
for f in $(find ~/Library/WebKit/xyz.block.buzz.desktop -name IndexedDB.sqlite3); do
  n=$(sqlite3 "file:$f?mode=ro" "select DatabaseName from IDBDatabaseInfo" 2>/dev/null)
  [ "$n" = "buzz-outbox-v2" ] && echo "$f"
done
cp "<path found>" outbox.sqlite3   # copy -wal and -shm too if present
sqlite3 outbox.sqlite3 ".tables"
```

Values are serialized by WebKit. Count rows per object store, and group by event kind, status and error text where
readable. Compare the count with Buzz's limit (`MAX_PENDING` in `src/features/relay/outbox.ts`).

**Team status in EL Hub.** Each person's last report time, EL Hub version, Buzz version and platform. A row that stopped
moving is evidence too: do not read it as "they did not update" until reports are known to succeed.

**Each teammate's Buzz version and platform.** From Team status, or ask. Behaviour often splits by Buzz version.

**Releases.**

```sh
gh api "repos/enrichlayer/buzz-plugins/actions/runs?per_page=20" --jq '.workflow_runs[] | [.created_at,.name,.head_branch,.head_sha[0:7],.conclusion] | @tsv'
gh run view <run-id> --log-failed
gh release view managed-policy            # Stable
gh release view managed-policy-bleeding   # Bleeding edge
```

Note which plugin versions each published policy pins, and when it was published.

## 2. Build a timeline

One table, oldest first, UTC: Buzz releases, our commits and releases, policy publications, CI failures, first
symptom, first report, diagnosis, fix verified. Include what went wrong while shipping the fix.

## 3. Find the root cause in Buzz's source

Read Buzz at the tags people run, not at `main`:

```sh
git clone https://github.com/block/buzz-app && cd buzz-app
git tag --sort=-creatordate | head
git show <tag>:<path>
git log --oneline <old-tag>..<new-tag> -- <path>
```

Find the exact function and line that refuses or breaks, and the commit that changed it. Then find what in our plugin
turned it into harm (retries, timers, missing cleanup).

## 4. Assess who is affected and whether the fix reaches them

For each group, say whether the fix arrives with no action:

- **macOS, Buzz >= 1.0.14:** silent update within about 5 minutes of the policy (EL Hub's `SILENT_POLL_MS`).
- **Linux and Windows:** no silent update. They must press Update.
- **An update that changes a plugin's host access** (`team/host-changes.json`) is held for each person's approval. Anyone
  holding an older one gets nothing newer until they approve.
- People on Buzz versions without the problem.

Check the Linux and Windows path, not only the Mac it was tested on. Say who must act and how they will be told.

## 5. Write the document

`docs/postmortems/<YYYY-MM-DD>-<slug>.md`, plain short sentences, with these sections in this order:

1. **Summary**: what broke, for whom, why, in a few lines.
2. **Impact**: who, how many, how long, what they could not do. `unknown` where not measured.
3. **Timeline**: the table from step 2.
4. **Root cause**: Buzz file and function at the tag, our file and function.
5. **Why it was not caught**: tests, checks and signals that missed it.
6. **Fix**: versions, commits, policy publication time, how it was verified and on which machines.
7. **Who the fix reaches and who must act**: the groups from step 4.
8. **Prevention**: a table of item, owner, status (Open, Added, Done).

## 6. Turn prevention into changes

Each prevention item becomes one of:

- a checked change: a test, a `npm run standards` rule, a CI step, or a guard listed in AGENTS.md "Pitfalls we have hit"
  (cause → rule → guard);
- a rule in AGENTS.md if it applies to every plugin;
- a task with an owner, named in the Prevention table.

Do not leave an item as prose only. Ship changes to Bleeding edge first (`buzz-plugins-release` skill).

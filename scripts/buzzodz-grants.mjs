// The upstream source that says what a plugin's host grants mean, hashed so a Buzz tag that changes it stops
// the buzzodz build until a person has re-read it (README, Our one change to buzzodz). The pieces, in order:
// crates/plugin-manager/src/lib.rs from HostGrants' attributes through ProcessArtifactSibling (every grant type),
// DEFAULT_HOST_COMMAND_OUTPUT_BYTES and effective_grants (the normalisation the patch compares after),
// Manager::host_grants and current_artifact (the installed manifest's grants, read on every command run),
// Manifest::validate's host command loop (it rejects a duplicate command id, so the dispatcher's first match is
// the only match), src-tauri/src/host_command.rs plugin_host_run_command (runs only a command id those grants
// declare), and every line under src-tauri/src and crates/plugin-manager/src (*.rs) that calls host_grants( or
// reads .commands, as "<path>: <trimmed line>" sorted, so a new call site or a second dispatcher changes the hash.
//
//   node scripts/buzzodz-grants.mjs hash <buzz-app checkout>
//   node scripts/buzzodz-grants.mjs check <buzz-app checkout> <reviewed list> <version>
import { createHash } from "node:crypto";
import { readdirSync, readFileSync, realpathSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";

/**
 * Lines from the one line starting with `start` (and the attribute lines right above it) through the first
 * later line equal to `end`, searched from the one line starting with `through` when given.
 */
function piece(lines, start, end, through = start) {
  const only = (prefix) => {
    const found = lines.flatMap((line, at) => (line.startsWith(prefix) ? [at] : []));
    if (found.length !== 1) throw new Error(`expected one line starting ${JSON.stringify(prefix)}, found ${found.length}`);
    return found[0];
  };
  let from = only(start);
  while (from > 0 && /^\s*#\[/.test(lines[from - 1])) from--;
  const last = only(through);
  if (last < from) throw new Error(`${JSON.stringify(through)} comes before ${JSON.stringify(start)}`);
  const to = lines.findIndex((line, at) => at >= last && line === end);
  if (to < 0) throw new Error(`no ${JSON.stringify(end)} after ${JSON.stringify(through)}`);
  return lines.slice(from, to + 1).join("\n");
}

/** Every `.rs` file under `dir`, recursively. */
function rustFiles(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return rustFiles(path);
    return entry.isFile() && entry.name.endsWith(".rs") ? [path] : [];
  });
}

/** Lines that call `host_grants(` or read `.commands`, as `<path>: <trimmed line>`, sorted. */
function grantUses(root) {
  return ["src-tauri/src", "crates/plugin-manager/src"]
    .flatMap((dir) => rustFiles(join(root, dir)))
    .flatMap((file) =>
      readFileSync(file, "utf8")
        .split("\n")
        .filter((line) => /host_grants\(|\.commands\b/.test(line))
        .map((line) => `${relative(root, file)}: ${line.trim()}`),
    )
    .sort();
}

/** The grant-defining source of a buzz-app checkout. Throws when a piece is missing or ambiguous. */
export function grantsSource(root) {
  const lib = readFileSync(join(root, "crates/plugin-manager/src/lib.rs"), "utf8").split("\n");
  const dispatch = readFileSync(join(root, "src-tauri/src/host_command.rs"), "utf8").split("\n");
  const constant = "pub const DEFAULT_HOST_COMMAND_OUTPUT_BYTES:";
  return [
    piece(lib, "pub struct HostGrants {", "}", "pub struct ProcessArtifactSibling {"),
    piece(lib, constant, lib.find((line) => line.startsWith(constant))),
    piece(lib, "fn effective_grants(", "}"),
    piece(lib, "    pub fn host_grants(", "    }"),
    piece(lib, "    fn current_artifact(", "    }"),
    piece(lib, "            let mut command_ids = std::collections::HashSet::new();", "            }", "            for command in &host.commands {"),
    piece(dispatch, "pub(crate) async fn plugin_host_run_command(", "}"),
    grantUses(root).join("\n"),
  ].join("\n\n");
}

export function grantsHash(root) {
  return createHash("sha256").update(grantsSource(root)).digest("hex");
}

/**
 * Reviewed hashes from the list: one `<sha256> <note>` per line, the note free text (which tags were read, and
 * what). `#` lines and blank lines are skipped; a hash is listed once.
 */
export function reviewedHashes(text) {
  const reviewed = text
    .split("\n")
    .filter((line) => line.trim() && !line.startsWith("#"))
    .map((line) => {
      const [hash, ...note] = line.split(" ");
      if (!/^[0-9a-f]{64}$/.test(hash) || note.join(" ").trim() === "") throw new Error(`bad reviewed-grants line: ${line}`);
      return { hash, note: note.join(" ") };
    });
  const hashes = reviewed.map((entry) => entry.hash);
  if (new Set(hashes).size !== hashes.length) throw new Error("a hash is listed twice in reviewed-grants");
  return reviewed;
}

/** Whether this file is the script node was asked to run, by real path (a symlink or percent-encoding is the same file). */
function isMain() {
  if (!process.argv[1]) return false;
  try {
    return realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url));
  } catch {
    return false;
  }
}

if (isMain()) {
  const [command, root, list, version] = process.argv.slice(2);
  try {
    const hash = grantsHash(root);
    if (command === "hash") {
      console.log(hash);
    } else if (command === "check") {
      const reviewed = reviewedHashes(readFileSync(list, "utf8")).find((entry) => entry.hash === hash);
      if (!reviewed) {
        console.log(
          `::error::Buzz ${version} changed the source that defines host grants or runs host commands (grants hash ${hash}). ` +
            "Do not publish: a person must re-read HostGrants, effective_grants, host_grants, Manifest::validate's command checks, " +
            "plugin_host_run_command and every host_grants( or .commands line " +
            "(scripts/buzzodz-grants.mjs), confirm a command id the installed manifest lacks is still refused, then add the hash " +
            "to buzzodz/reviewed-grants.txt (README, Our one change to buzzodz).",
        );
        process.exit(1);
      }
      console.log(`grants hash ${hash} reviewed: ${reviewed.note}`);
    } else {
      throw new Error("usage: buzzodz-grants.mjs hash <buzz-app> | check <buzz-app> <reviewed list> <version>");
    }
  } catch (error) {
    console.log(`::error::Buzz ${version ?? ""} grants source: ${error.message}`);
    process.exit(1);
  }
}

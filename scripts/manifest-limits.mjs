// Buzz refuses to load a plugin whose manifest breaks these rules: an install says "This repository has no
// plugin at <folder>" and a managed update never applies. Limits from block/buzz-app
// crates/plugin-manager/src/lib.rs (Manifest::validate, v1.0.12-preview.5).
const bytes = (text) => Buffer.byteLength(text, "utf8");

/** The rules manifest (parsed manifest.json) breaks, each prefixed with label; [] when Buzz will load it. */
export function manifestProblems(manifest, label) {
  const m = manifest ?? {};
  const problems = [];
  if (m.apiVersion !== 1) problems.push(`${label}: apiVersion`);
  if (!(typeof m.name === "string" && m.name.trim() && bytes(m.name) <= 80)) problems.push(`${label}: name 1–80 bytes`);
  if (m.description !== undefined && !(typeof m.description === "string" && m.description.trim() && bytes(m.description) <= 280)) {
    problems.push(`${label}: description 1–280 bytes, is ${typeof m.description === "string" ? bytes(m.description) : typeof m.description}`);
  }
  const tags = m.discovery?.tags ?? [];
  if (tags.length > 16) problems.push(`${label}: at most 16 discovery tags`);
  if (new Set(tags).size !== tags.length) problems.push(`${label}: duplicate discovery tag`);
  for (const tag of tags) if (!(typeof tag === "string" && tag.trim() && bytes(tag) <= 80 && !/[\x00-\x1f\x7f]/.test(tag))) problems.push(`${label}: tag ${tag}`);
  return problems;
}

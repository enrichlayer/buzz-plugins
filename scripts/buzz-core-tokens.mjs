// Writes shared/buzz-core-tokens.json, the custom properties a plugin may use (npm run standards, rule "tokens"),
// from a checkout of block/buzz-app at the newest Buzz in team/buzz-versions.json:
//   node scripts/buzz-core-tokens.mjs <path to a block/buzz-app checkout>
// Buzz's plugin authoring guide (docs/plugin-authoring-guide.md:367): "Rely only on the `core` roles in
// src/shared/design-system/tokens/registry.ts; other custom properties, classes and `data-*` attributes are internal."
// The registry's scales (space, radius, motion, elevation, blur) and type families have no status; the guide's UI
// section points plugins at them (var(--space-panel-inset), var(--space-2)). Needs a Node that strips TypeScript
// types (22.18 or later).
import { execFileSync } from "node:child_process";
import { copyFileSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
export const TOKENS_FILE = join(root, "shared/buzz-core-tokens.json");

/** The token lists of registry.ts's module exports. */
export function coreTokens(registry) {
  const core = (list) => list.filter((entry) => entry.status === "core");
  return {
    colour: [...new Set(registry.ROLE_GROUPS.flatMap((group) => core(group.roles).map((role) => role.variable)))],
    type: core(registry.TYPE_ROLES).flatMap((role) => [`--${role.token}`, `--${role.token}--line-height`]),
    font: registry.TYPE_FAMILIES.map((family) => `--${family.token}`),
    space: [...registry.SPACE, ...registry.SPACE_ROLES].map((entry) => entry.variable),
    radius: registry.RADII.map((entry) => entry.variable),
    motion: registry.MOTION.map((entry) => entry.variable),
    elevation: registry.ELEVATION.map((entry) => entry.variable),
    blur: registry.BLUR.map((entry) => entry.variable),
  };
}

async function main(checkout) {
  const tokens = join(checkout, "src/shared/design-system/tokens");
  const git = (...args) => execFileSync("git", ["-C", checkout, ...args], { encoding: "utf8" }).trim();
  // registry.ts imports "./brand" without an extension, which Node's loader needs: copy both and name it.
  const dir = mkdtempSync(join(tmpdir(), "buzz-registry-"));
  try {
    copyFileSync(join(tokens, "brand.ts"), join(dir, "brand.ts"));
    writeFileSync(join(dir, "registry.ts"), readFileSync(join(tokens, "registry.ts"), "utf8").replace(/from "\.\/brand"/g, 'from "./brand.ts"'));
    const registry = await import(pathToFileURL(join(dir, "registry.ts")).href);
    const fixture = {
      source: "block/buzz-app src/shared/design-system/tokens/registry.ts",
      tag: git("describe", "--tags", "--exact-match"),
      commit: git("rev-parse", "HEAD"),
      note: "Written by scripts/buzz-core-tokens.mjs: ROLE_GROUPS roles with status \"core\" (colours), TYPE_ROLES with status \"core\" (as --<token> and --<token>--line-height), TYPE_FAMILIES, and the registry's SPACE, SPACE_ROLES, RADII, MOTION, ELEVATION and BLUR scales.",
      ...coreTokens(registry),
    };
    writeFileSync(TOKENS_FILE, `${JSON.stringify(fixture, null, 2)}\n`);
    console.log(`wrote ${TOKENS_FILE} from ${fixture.tag} (${fixture.commit})`);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (!process.argv[2]) {
    console.error("usage: node scripts/buzz-core-tokens.mjs <path to a block/buzz-app checkout>");
    process.exit(2);
  }
  await main(process.argv[2]);
}

// Block's standards for Buzz plugins, checked over every plugin folder (npm run standards; the test is
// shared/test/buzz-standards.test.mjs). Each rule quotes the Block document it enforces, with the file and line at the
// versions named in SOURCES, so a failure tells the author which rule they broke and how to fix it.
//
// The checks read what Buzz runs (<folder>/plugin.js, parsed with Rolldown's parser) and the manifest; the readable
// source rule also reads <folder>/src. Plugins that broke rules before the checks existed carry their known
// violations in shared/buzz-standards-baseline.json, a ratchet: a violation beyond the baseline fails, and so does a
// baseline entry that is no longer needed, so the baseline only shrinks. `npm run standards -- --update` rewrites it
// after a fix, and refuses while anything is new. Brand artwork that may name colours is declared, with its reason,
// in shared/buzz-standards-exceptions.json.
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { parseAst } from "rolldown/parseAst";
import postcss from "postcss";
import { manifestProblems } from "./manifest-limits.mjs";

const root = fileURLToPath(new URL("../", import.meta.url));
export const BASELINE_FILE = join(root, "shared/buzz-standards-baseline.json");
export const EXCEPTIONS_FILE = join(root, "shared/buzz-standards-exceptions.json");
export const TOKENS_FILE = join(root, "shared/buzz-core-tokens.json");

/** Where each citation points. */
export const SOURCES = {
  guide: "block/buzz-app v1.0.12-preview.5 docs/plugin-authoring-guide.md",
  registry: "block/buzz-app v1.0.12-preview.5 src/shared/design-system/tokens/registry.ts",
  design: "block/buzz-app v1.0.12-preview.5 src/shared/design-system/DESIGN.md",
  plugins: "block/buzz-app v1.0.12-preview.5 docs/plugins.md",
  manager: "block/buzz-app v1.0.12-preview.5 crates/plugin-manager/src/lib.rs",
  verification: "block/buzz-plugins a74d524 VERIFICATION.md",
  spec: "block/buzz-plugins a74d524 SPEC.md",
  audit: "block/buzz-plugins a74d524 indexer/audit.ts",
  ours: "this repository, docs/cross-plugin-contract.md",
};

/** Every rule: what Block says (quoted), where (SOURCES key and line), and how to fix a violation. */
export const RULES = {
  "inject-undeclared": {
    title: "every core service used is in inject",
    source: "guide:54",
    quote: "Declare every service in `inject`. `apply` runs only once all are available, so a missing one means it never runs.",
    fix: "Add the service to `inject` (a core service), or read it with ctx.reflect.get(\"name\") if the guide lists it as optional.",
  },
  "inject-unused": {
    title: "inject lists nothing the plugin does not use",
    source: "guide:54",
    quote: "Declare every service in `inject`. `apply` runs only once all are available.",
    fix: "Remove the entry: activation waits for every injected service, so an unused one only delays or blocks it.",
  },
  "optional-service": {
    title: "optional services only, and only through ctx.reflect.get(\"name\")",
    source: "guide:54",
    quote: "Optional services (`sidebarSections`, `subjectLift`, `notices`, `pluginInstaller`, `seen`, `tours`, `ui`, `communityJoin`) aren't listed in `inject`: read them with `ctx.reflect.get(\"name\")`, which returns `undefined` on hosts without them.",
    fix: "Read only the guide's optional services through ctx.reflect.get, with a literal name; inject core services instead (guide:75-100 lists them).",
  },
  "internal-service": {
    title: "no ctx service outside the documented ones",
    source: "guide:7, guide:75-100",
    quote: "The reference is the code: the author types in `src/plugins/author.ts`. (Services table: pages, panels, settingsCards, accountActions, conversation, agents, shortcuts, navigation, notifications, decisions, speech, browser, host.)",
    fix: "Use a documented service from the guide's Services table (or relay, in the author types); an internal service is not part of the plugin API.",
  },
  "undocumented-global": {
    title: "no Buzz internals through globals (Tauri IPC and the like)",
    source: "guide:7, verification:24, verification:26",
    quote: "The reference is the code: the author types. / Access: everything in the manifest's `host` is needed … / Behaviour: … doesn't load code at run time.",
    fix: "Use the ctx service that does the job (for example ctx.agents.create instead of __TAURI_INTERNALS__.invoke(\"app_agent_create\")); ask Block for an API where none exists.",
  },
  "host-markers": {
    title: "no Buzz data-* markers, dark-mode markers included",
    source: "guide:367",
    quote: "Use host color tokens (`var(--...)`) so light and dark themes both work. Rely only on the `core` roles in registry.ts; other custom properties, classes and `data-*` attributes are internal.",
    fix: "Style with core tokens, which already switch between light and dark; do not read or select Buzz's [data-color-mode], .dark or other markers. data-navigation-unread (guide:369) is the documented exception.",
  },
  "host-classes": {
    title: "no Buzz-internal classes",
    source: "guide:366, guide:367",
    quote: "Use the `ui` controls … Use `className=\"ui-card\"` for a card. / Other custom properties, classes and `data-*` attributes are internal.",
    fix: "Use ctx.reflect.get(\"ui\") controls or your own classes instead of Buzz's (buzz-button, navigation-item, …); ui-card is the documented class.",
  },
  "host-dom": {
    title: "no DOM queries into Buzz's own elements",
    source: "guide:361, guide:367, plugins:40",
    quote: "The host supplies the shell, navigation, error boundaries, and the outer surface of panels and Settings. / Other … classes and `data-*` attributes are internal. / Treat every specific as unstable.",
    fix: "Get the value from a service (for example the message from conversation.registerMessageAction) instead of reading Buzz's DOM, root element or computed styles.",
  },
  tokens: {
    title: "only core tokens from Buzz's registry",
    source: "guide:367, registry:34, registry:13",
    quote: "Rely only on the `core` roles in registry.ts. / \"A public role. The only layer a screen may use.\" / \"A private ramp step. Components never reference these.\"",
    fix: "Use a token listed in shared/buzz-core-tokens.json (core colour and type roles, space, radius, motion, elevation, blur, font families), or a custom property of your own named --el-*; never redefine Buzz's.",
  },
  colours: {
    title: "no hard-coded colours outside declared logo artwork",
    source: "guide:367",
    quote: "Use host color tokens (`var(--...)`) so light and dark themes both work.",
    fix: "Use a core colour role (a literal may stay only as the fallback inside var(--role, #…)); brand artwork is declared with its reason in shared/buzz-standards-exceptions.json.",
  },
  fonts: {
    title: "no custom fonts",
    source: "guide:361, design:197-199",
    quote: "Don't add your own page frame, overlays, global styles or theme. / The checks reject … custom spacing, fonts and text sizes.",
    fix: "Inherit Buzz's font, or use var(--font-sans) / var(--font-mono) and the type roles (var(--text-body-sm) …); no @font-face, embedded fonts or font-family names.",
  },
  "scoped-styles": {
    title: "every CSS selector scoped under the plugin's root",
    source: "guide:361",
    quote: "Don't add your own page frame, overlays, global styles or theme.",
    fix: "Start every selector with your plugin's root attribute or class ([data-el-…] or .el-…), after an optional :root prefix; name keyframes el-….",
  },
  "style-in-render": {
    title: "no <style> element rendered by a component",
    source: "guide:361, guide:55",
    quote: "Don't add your own … global styles. / Own everything you start with `ctx.effect(…)`.",
    fix: "Add one stylesheet in apply and remove it in ctx.effect, instead of a <style> per rendered message or panel.",
  },
  overlays: {
    title: "no overlays of our own",
    source: "guide:361, guide:99",
    quote: "Don't add your own page frame, overlays, global styles or theme. / `ui`: the host's own controls: `Button`, `Input`, `Field`, `Switch`, `Dialog`, and `Menu`.",
    fix: "Render inside the surface Buzz gives you (page, panel, message), and use ui.Dialog for dialogs; no document.body nodes, showModal() or position: fixed.",
  },
  "host-controls": {
    title: "Buzz's ui controls instead of raw buttons and fields",
    source: "guide:366, guide:99",
    quote: "Use the `ui` controls for buttons, fields, switches, dialogs and action menus. / Fall back to plain elements when missing.",
    fix: "Render ctx.reflect.get(\"ui\") Button/Input/Field/Switch/Menu; keep one plain fallback per kind (a fallback component) for hosts without ui.",
  },
  clipboard: {
    title: "clipboard through the host",
    source: "guide:353",
    quote: "`await ctx.host.writeClipboardText?.(text)` copies plain text the way Buzz does. It needs no grant; check it exists.",
    fix: "Call ctx.host.writeClipboardText?.(text), with navigator.clipboard only as the fallback right after it.",
  },
  "storage-keys": {
    title: "storage keys under the plugin's id",
    source: "ours, guide:57",
    quote: "Buzz's guide is silent on storage keys and warns that global side effects aren't contained; our rule: localStorage is shared by every plugin, so each key starts with the plugin's id, and the shared keys are documented.",
    fix: "Name the key <manifest id>.<name> (for example enrichlayer.enrich.settings), or use a shared key from docs/cross-plugin-contract.md.",
  },
  "agent-tools": {
    title: "agent tool names and schemas",
    source: "guide:130",
    quote: "Agent tool names match `/^[a-z][a-z0-9_]{0,63}$/` and are unique across plugins; prefix them with your plugin.",
    fix: "Name the tool <plugin>_<action> (the last segment of the manifest id, - as _), and give it an inputSchema of type \"object\".",
  },
  "agent-instructions": {
    title: "short addInstructions text",
    source: "guide:130",
    quote: "`addInstructions` text is sent on every turn, so keep it short.",
    fix: "Keep it to 600 characters (our limit): move detail into the tool descriptions.",
  },
  "manifest-limits": {
    title: "a manifest Buzz will load",
    source: "manager:362-364, guide:49",
    quote: "Manifest: `id`, `name`, `apiVersion` (`1`), and optional `description`, `discovery` and `host`. / description \"must contain 1–280 bytes of text\".",
    fix: "Fix the field named (scripts/manifest-limits.mjs has Buzz's limits).",
  },
  "manifest-category": {
    title: "discovery.category is one of Block's categories",
    source: "spec:57, guide:49",
    quote: "category: productivity  # communication | agents | agent-tools | developer-tools-and-integrations | people-and-communities | productivity",
    fix: "Add \"discovery\": { \"category\": …, \"tags\": […] } with one of Block's six categories.",
  },
  "min-buzz-version": {
    title: "no minBuzzVersion while a supported Buzz predates the field",
    source: "guide:50",
    quote: "A Buzz from before the field rejects it as an unknown key, so it refuses too.",
    fix: "Remove minBuzzVersion until every version in team/buzz-versions.json knows the field (1.0.12-preview.5 and later); feature-detect instead.",
  },
  "grant-shell": {
    title: "no shell or interpreter grants",
    source: "verification:26, verification:24",
    quote: "Behaviour: the source … doesn't load code at run time. / Access: everything in the manifest's `host` is needed.",
    fix: "Grant the program you run with fixed arguments, not sh/bash/zsh/env or -c scripts.",
  },
  "grant-unused": {
    title: "every host grant is used",
    source: "verification:24",
    quote: "Access. Everything in the manifest's `host` is needed for what the plugin does.",
    fix: "Remove the grant, or use it by its id (commands and processes) or origin (networkOrigins).",
  },
  "block-dynamic-code": {
    title: "Block's audit flag dynamic-code",
    source: "spec:79, audit:33-45, verification:25",
    quote: "`dynamic-code`: `eval(`, `new Function(`, or a string passed to `setTimeout`/`setInterval`.",
    fix: "Remove the dynamic code; Block's listing stays \"not yet cleared\" until a maintainer reviews it.",
  },
  "block-obfuscated": {
    title: "Block's audit flag obfuscated",
    source: "spec:80, audit:47-64, verification:25",
    quote: "`obfuscated`: a line over 5000 characters with more than 30% `\\x`/`\\u` escapes, or a base64 blob over 20 KB.",
    fix: "Remove the blob (embedded fonts and images are the usual cause; see the fonts rule).",
  },
  "block-undeclared-origin": {
    title: "Block's audit flag undeclared-origin",
    source: "spec:81, audit:66-93, verification:25",
    quote: "`undeclared-origin`: an `https://` URL literal whose origin isn't in `networkOrigins`.",
    fix: "Declare the origin in host.networkOrigins if the plugin requests it, or build a link without an https:// literal; else explain it when asking Block to clear the listing.",
  },
  "block-size": {
    title: "Block's audit flag size",
    source: "spec:82, audit:4",
    quote: "`size`: `plugin.js` over 3 MiB.",
    fix: "Make plugin.js smaller than 3 MiB.",
  },
  "readable-source": {
    title: "readable source, no vendored bundles",
    source: "verification:22-23",
    quote: "Source. The repository has readable source for `plugin.js`, with a committed lockfile if it has dependencies. A plugin that ships only a bundle can't be verified.",
    fix: "Add the dependency to package.json and build it from src/ (npm run build), instead of committing minified code (lines over 3,000 characters of code, or React's own bundle).",
  },
};

/** The guide's optional services, read through ctx.reflect.get (guide:54, 97). */
export const OPTIONAL_SERVICES = new Set(["sidebarSections", "subjectLift", "notices", "pluginInstaller", "seen", "tours", "ui", "communityJoin", "conversationFocus"]);
/** The guide's Services table (guide:75-100), plus relay and react from the author types. */
export const CORE_SERVICES = new Set(["react", "relay", "pages", "panels", "settingsCards", "accountActions", "conversation", "agents", "shortcuts", "navigation", "notifications", "decisions", "speech", "browser", "host"]);
/** Members of Cordis's context itself, not services. */
const CONTEXT_MEMBERS = new Set(["effect", "reflect", "pluginOwner", "on", "off", "once", "emit", "parallel", "serial", "bail", "root", "scope", "runtime", "plugin", "inject", "provide", "set", "get", "extend", "isolate", "intercept", "mixin", "registry", "events", "lifecycle", "logger", "name", "filter", "fork", "dispose"]);
/** Block's directory categories (block/buzz-plugins indexer/types.ts:1-8, SPEC.md:57). */
export const CATEGORIES = ["communication", "agents", "agent-tools", "developer-tools-and-integrations", "people-and-communities", "productivity"];
/** Buzz's own data-* markers that plugins have read or styled (the audit's list), and the documented exception. */
const HOST_DATA = /\bdata-(color-mode|accent|message-id|channel-timeline|message-action-anchor|panel-dock|panel-resize|sidebar-group-icon|buzz-surface|shape|button-shape)\b(?!-)/g;
const HOST_DATASET = new Set(["colorMode", "accent", "messageId", "channelTimeline", "messageActionAnchor", "panelDock", "panelResize", "sidebarGroupIcon", "buzzSurface", "buttonShape"]);
/** Buzz's own classes (its controls, shell and navigation) and its design viewer's dark marker. */
const HOST_CLASS = /^(buzz-[\w-]+|navigation-item[\w-]*|shell-[\w-]+|panel|dark|ui-[\w-]+)$/;
const DOCUMENTED_CLASSES = new Set(["ui-card"]);
/** Custom properties a plugin may define for itself. */
const OWN_PROPERTY = /^--el-/;
/** Shared localStorage keys and prefixes (docs/cross-plugin-contract.md). */
export const SHARED_STORAGE = ["enrichlayer.plugin-version:", "enrichlayer.team-defaults.v1"];
const RAW_CONTROLS = new Set(["button", "input", "select", "textarea"]);
/** A use of one of Buzz's ui controls (ui.Button, hostUi?.Menu …). */
const UI_CONTROL = /\b[\w$]*[uU]i\??\.(Button|Input|Field|Switch|Dialog|Menu)\b/;
const QUERY_METHODS = new Set(["querySelector", "querySelectorAll", "closest", "matches", "getElementsByClassName"]);
const BODY_INSERT = new Set(["append", "appendChild", "prepend", "insertBefore", "insertAdjacentElement", "insertAdjacentHTML", "replaceChildren"]);
const SHELLS = new Set(["sh", "bash", "zsh", "dash", "fish", "env", "osascript", "python", "python3", "node", "perl", "ruby"]);
const COLOUR = /#[0-9a-f]{3,8}\b|\b(?:rgba?|hsla?|oklch|oklab|lab|lch|hwb|color)\([^()]*\)/gi;
const WHOLE_COLOUR = /^\s*(#(?:[0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})|(?:rgba?|hsla?|oklch|oklab|lab|lch|hwb)\([^()]*\))\s*$/i;
/** CSS's named colours (CSS Color 4), counted in colour properties only (color: white; fill: red). */
const NAMED_COLOUR = new RegExp(`(?:^|[\\s,(])(${"aliceblue antiquewhite aqua aquamarine azure beige bisque black blanchedalmond blue blueviolet brown burlywood cadetblue chartreuse chocolate coral cornflowerblue cornsilk crimson cyan darkblue darkcyan darkgoldenrod darkgray darkgreen darkgrey darkkhaki darkmagenta darkolivegreen darkorange darkorchid darkred darksalmon darkseagreen darkslateblue darkslategray darkslategrey darkturquoise darkviolet deeppink deepskyblue dimgray dimgrey dodgerblue firebrick floralwhite forestgreen fuchsia gainsboro ghostwhite gold goldenrod gray green greenyellow grey honeydew hotpink indianred indigo ivory khaki lavender lavenderblush lawngreen lemonchiffon lightblue lightcoral lightcyan lightgoldenrodyellow lightgray lightgreen lightgrey lightpink lightsalmon lightseagreen lightskyblue lightslategray lightslategrey lightsteelblue lightyellow lime limegreen linen magenta maroon mediumaquamarine mediumblue mediumorchid mediumpurple mediumseagreen mediumslateblue mediumspringgreen mediumturquoise mediumvioletred midnightblue mintcream mistyrose moccasin navajowhite navy oldlace olive olivedrab orange orangered orchid palegoldenrod palegreen paleturquoise palevioletred papayawhip peachpuff peru pink plum powderblue purple rebeccapurple red rosybrown royalblue saddlebrown salmon sandybrown seagreen seashell sienna silver skyblue slateblue slategray slategrey snow springgreen steelblue tan teal thistle tomato turquoise violet wheat white whitesmoke yellow yellowgreen".replaceAll(" ", "|")})(?=$|[\\s,)!;])`, "gi");
const CSS_COLOUR_PROPERTY = /^(color|background|background-color|background-image|border|border-(top|right|bottom|left|block|inline)(-(start|end))?|border(-(top|right|bottom|left))?-color|outline|outline-color|fill|stroke|stop-color|flood-color|lighting-color|caret-color|accent-color|column-rule|column-rule-color|text-decoration|text-decoration-color|text-emphasis-color|box-shadow|text-shadow|--[\w-]+)$/i;
const COLOUR_PROPS = /^(color|background|backgroundColor|fill|stroke|borderColor|border|borderTop|borderBottom|borderLeft|borderRight|outline|outlineColor|boxShadow|textShadow|stopColor|caretColor|accentColor|textDecorationColor|floodColor|lightingColor)$/;
const INSTRUCTIONS_LIMIT = 600;
const LONG_CODE_LINE = 3000;
/** Block's audit (indexer/audit.ts:4-20). */
const SIZE_LIMIT_BYTES = 3 * 1024 * 1024;
const LONG_LINE = 5000;
const ESCAPE_RATIO = 0.3;
const BASE64_RUN = 20 * 1024;
const IGNORED_HOSTS = new Set(["github.com", "www.w3.org", "json-schema.org", "schemas.xmlsoap.org", "schemas.openxmlformats.org", "schemas.microsoft.com", "purl.org", "ns.adobe.com", "xmlns.com", "www.sitemaps.org"]);
/** minBuzzVersion is known from this Buzz on (src/plugins/api.ts); 1.0.12-preview.4 and older reject it. */
export const MIN_BUZZ_VERSION_SINCE = "1.0.12-preview.5";
/** Stands in for a value the checker cannot work out (a template's runtime expression). */
const UNKNOWN = "\u0001";

// ── Reading a plugin ────────────────────────────────────────────────────────────────────────────────────────────

/** Folders with a manifest.json (not dot-folders or node_modules), sorted. */
export function pluginFolders(base = root) {
  return readdirSync(base, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && !entry.name.startsWith(".") && entry.name !== "node_modules" && existsSync(join(base, entry.name, "manifest.json")))
    .map((entry) => entry.name)
    .sort();
}

/** Text files under dir (src/ of a TypeScript plugin), relative paths, skipping tests and fixtures. */
function sourceFiles(dir) {
  const found = {};
  const visit = (path) => {
    for (const name of readdirSync(path)) {
      const full = join(path, name);
      if (statSync(full).isDirectory()) { if (name !== "node_modules" && name !== "fixtures") visit(full); continue; }
      if (/\.(ts|tsx|js|mjs|jsx|css)$/.test(name) && !/\.test\./.test(name)) found[relative(dir, full)] = readFileSync(full, "utf8");
    }
  };
  if (existsSync(join(dir, "src"))) visit(join(dir, "src"));
  return found;
}

/** Everything the checks read for one folder. */
export function readPlugin(folder, base = root) {
  const dir = join(base, folder);
  return {
    folder,
    manifest: JSON.parse(readFileSync(join(dir, "manifest.json"), "utf8")),
    code: readFileSync(join(dir, "plugin.js"), "utf8"),
    sources: sourceFiles(dir),
  };
}

export const readExceptions = () => (existsSync(EXCEPTIONS_FILE) ? JSON.parse(readFileSync(EXCEPTIONS_FILE, "utf8")).plugins ?? {} : {});
export const readBaseline = () => (existsSync(BASELINE_FILE) ? JSON.parse(readFileSync(BASELINE_FILE, "utf8")).plugins ?? {} : {});
export const readBuzzVersions = (base = root) => JSON.parse(readFileSync(join(base, "team/buzz-versions.json"), "utf8"));
let coreTokenCache;
export function coreTokenSet() {
  if (!coreTokenCache) {
    const fixture = JSON.parse(readFileSync(TOKENS_FILE, "utf8"));
    coreTokenCache = new Set(["colour", "type", "font", "space", "radius", "motion", "elevation", "blur"].flatMap((group) => fixture[group]));
  }
  return coreTokenCache;
}

// ── Small helpers ───────────────────────────────────────────────────────────────────────────────────────────────

function lineStarts(text) {
  const starts = [0];
  for (let i = text.indexOf("\n"); i !== -1; i = text.indexOf("\n", i + 1)) starts.push(i + 1);
  return starts;
}
function lineAt(starts, index) {
  let lo = 0;
  let hi = starts.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (starts[mid] <= index) lo = mid;
    else hi = mid - 1;
  }
  return lo + 1;
}

const FUNCTIONS = new Set(["FunctionDeclaration", "FunctionExpression", "ArrowFunctionExpression"]);
/**
 * Visits every node with its parent, the key it sits under, the names of the declarations and properties around it,
 * and the nearest function around it.
 */
function walk(node, visit, parent = null, key = null, names = [], fn = null) {
  if (!node || typeof node.type !== "string") return;
  visit(node, parent, key, names, fn);
  const innerFn = FUNCTIONS.has(node.type) ? node : fn;
  let inner = names;
  if (node.type === "VariableDeclarator" && node.id?.type === "Identifier") inner = [...names, node.id.name];
  else if ((node.type === "FunctionDeclaration" || node.type === "ClassDeclaration") && node.id?.name) inner = [...names, node.id.name];
  else if (node.type === "Property" && !node.computed && (node.key?.type === "Identifier" || node.key?.type === "Literal")) inner = [...names, String(node.key.name ?? node.key.value)];
  for (const [childKey, value] of Object.entries(node)) {
    if (childKey === "type" || childKey === "start" || childKey === "end" || childKey === "loc" || childKey === "range") continue;
    if (Array.isArray(value)) { for (const child of value) if (child && typeof child.type === "string") walk(child, visit, node, childKey, inner, innerFn); }
    else if (value && typeof value.type === "string") walk(value, visit, node, childKey, inner, innerFn);
  }
}

const unwrap = (node) => (node?.type === "ChainExpression" ? node.expression : node);
const propName = (member) => {
  const m = unwrap(member);
  if (m?.type !== "MemberExpression") return null;
  if (!m.computed && m.property.type === "Identifier") return m.property.name;
  if (m.property.type === "Literal" && typeof m.property.value === "string") return m.property.value;
  return null;
};
const isIdent = (node, name) => unwrap(node)?.type === "Identifier" && (name === undefined || unwrap(node).name === name);
const isGlobalObject = (node) => isIdent(node, "window") || isIdent(node, "globalThis") || isIdent(node, "self");
/** document, window.document or globalThis.document. */
const isDocument = (node) => isIdent(node, "document") || (unwrap(node)?.type === "MemberExpression" && isGlobalObject(unwrap(node).object) && propName(node) === "document");
/** The object of a DOM createElement call (document, doc, ownerDocument …), not React's. */
const isDomDocument = (node) => isDocument(node) || /doc/i.test(unwrap(node)?.type === "Identifier" ? unwrap(node).name : propName(node) ?? "");
const isDocumentPart = (node, part) => unwrap(node)?.type === "MemberExpression" && isDocument(unwrap(node).object) && propName(node) === part;

/** A string expression's value; runtime parts become UNKNOWN. Constants are inlined when short (selector prefixes). */
function stringValue(node, consts, depth = 0) {
  node = unwrap(node);
  if (!node || depth > 8) return null;
  if (node.type === "Literal") return typeof node.value === "string" ? node.value : null;
  if (node.type === "TemplateLiteral") {
    let out = node.quasis[0].value.cooked ?? "";
    node.expressions.forEach((expression, i) => {
      const value = stringValue(expression, consts, depth + 1);
      out += (value ?? UNKNOWN) + (node.quasis[i + 1].value.cooked ?? "");
    });
    return out;
  }
  if (node.type === "BinaryExpression" && node.operator === "+") {
    const left = stringValue(node.left, consts, depth + 1);
    const right = stringValue(node.right, consts, depth + 1);
    if (left === null && right === null) return null;
    return (left ?? UNKNOWN) + (right ?? UNKNOWN);
  }
  // SIDEBAR_MARKUP.row, with SIDEBAR_MARKUP a module-level object of strings.
  if (node.type === "MemberExpression" && unwrap(node.object)?.type === "Identifier" && consts.get(unwrap(node.object).name)?.type === "ObjectExpression") {
    const name = propName(node);
    const property = consts.get(unwrap(node.object).name).properties.find((p) => p.type === "Property" && propNameOfKey(p) === name);
    return property ? stringValue(property.value, consts, depth + 1) : null;
  }
  if (node.type === "Identifier" && consts.has(node.name)) {
    const init = consts.get(node.name);
    const value = init ? stringValue(init, consts, depth + 1) : null;
    // Inside a larger string only short constants are inlined (a selector prefix, a key's stem): a stylesheet built
    // from other stylesheets (DECK_CSS + BUZZ_COMPONENT_CSS) is checked where each is defined, once.
    return depth > 0 && value !== null && value.length > 200 ? UNKNOWN : value;
  }
  return null;
}

const stripComments = (css) => css.replace(/\/\*[\s\S]*?\*\//g, "");
/**
 * A value with the fallbacks of core tokens removed: var(--text-standard, #fff) → var(--text-standard). A fallback
 * of any other custom property stays, since Buzz defines no value for it and the fallback is what people see.
 */
function withoutFallbacks(value) {
  let out = "";
  let i = 0;
  while (i < value.length) {
    const at = value.indexOf("var(", i);
    if (at < 0) { out += value.slice(i); break; }
    out += value.slice(i, at);
    let depth = 0;
    let end = at + 3;
    let comma = -1;
    for (; end < value.length; end++) {
      if (value[end] === "(") depth++;
      else if (value[end] === ")") { if (--depth === 0) break; }
      else if (value[end] === "," && depth === 1 && comma < 0) comma = end;
    }
    const name = /^var\(\s*(--[\w-]+)/.exec(value.slice(at, end + 1))?.[1];
    if (comma < 0) out += value.slice(at, end + 1);
    else if (coreTokenSet().has(name)) out += `${value.slice(at, comma)})`;
    else out += `${value.slice(at, comma + 1)}${withoutFallbacks(value.slice(comma + 1, end))})`;
    i = end + 1;
  }
  return out;
}
/** Whether a string looks like a stylesheet (selector { property: value }). */
const looksLikeCss = (text) => /[^{};]+\{\s*(--)?[a-z-]+\s*:[^{}]*\}/i.test(text) || /@(font-face|keyframes|media)\b/.test(text);

/** A selector list split at its top-level commas. */
function selectorList(prelude) {
  const parts = [];
  let depth = 0;
  let start = 0;
  for (let i = 0; i < prelude.length; i++) {
    const c = prelude[i];
    if (c === "(" || c === "[") depth++;
    else if (c === ")" || c === "]") depth--;
    else if (c === "," && depth === 0) { parts.push(prelude.slice(start, i).trim()); start = i + 1; }
  }
  return [...parts, prelude.slice(start).trim()].filter(Boolean);
}
const classesOf = (selector) => [...selector.replace(/\[[^\]]*\]/g, "").matchAll(/\.(-?[_a-zA-Z][\w-]*)/g)].map((m) => m[1]);
const dataAttributesOf = (selector) => [...selector.matchAll(/\[\s*(data-[\w-]+)/g)].map((m) => m[1]);
/**
 * Whether a selector sits under a plugin's own root: after an optional :root / html prefix (with any qualifiers), its
 * first compound names one of our attributes or classes ([data-el-…], .el-…), possibly inside :is()/:where().
 */
function scopedSelector(selector) {
  if (selector.includes(UNKNOWN)) return true; // built at run time: cannot judge
  let rest = selector.trim();
  const prefix = /^(?::root|html)(?:\[[^\]]*\]|\.[\w-]+|:root|:not\([^)]*\)|:where\([^)]*\)|:is\([^)]*\))*/.exec(rest);
  if (prefix) {
    rest = rest.slice(prefix[0].length);
    // The root element itself is global, even with our marker on it (:root[data-el-x] { --text-standard: … }).
    if (/^\s*$/.test(rest)) return false;
  }
  const first = rest.trim().split(/\s*[\s>+~]\s*/)[0];
  return /\[data-el-[\w-]*|\.el-[\w-]+/.test(first);
}

function semverParts(version) {
  const m = /^(\d+)\.(\d+)\.(\d+)(?:-[a-z]+\.?(\d+))?/.exec(version) ?? [];
  return [Number(m[1] ?? 0), Number(m[2] ?? 0), Number(m[3] ?? 0), m[4] === undefined ? Infinity : Number(m[4])];
}
function versionBefore(a, b) {
  const x = semverParts(a);
  const y = semverParts(b);
  for (let i = 0; i < 4; i++) if (x[i] !== y[i]) return x[i] < y[i];
  return false;
}

// ── Block's directory audit (block/buzz-plugins indexer/audit.ts, ported line for line) ─────────────────────────

/** Block's flags for plugin.js: [{ code, detail, items }], the scan indexer/audit.ts scanPlugin runs. */
export function blockAuditFlags(text, networkOrigins = [], bytes = Buffer.byteLength(text, "utf8")) {
  const flags = [];
  const starts = lineStarts(text);
  const dynamic = [["eval(", /\beval\s*\(/g], ["new Function(", /\bnew\s+Function\s*\(/g], ["setTimeout with a string", /\bsetTimeout\s*\(\s*["'`]/g], ["setInterval with a string", /\bsetInterval\s*\(\s*["'`]/g]];
  const found = [];
  for (const [label, re] of dynamic) {
    const matches = [...text.matchAll(re)];
    if (matches.length) found.push({ key: label, line: lineAt(starts, matches[0].index), count: matches.length });
  }
  if (found.length) flags.push({ code: "dynamic-code", items: found });
  const escape = /\\x[0-9a-fA-F]{2}|\\u[0-9a-fA-F]{4}|\\u\{[0-9a-fA-F]{1,6}\}/g;
  let obfuscated = null;
  let lineNo = 0;
  for (const line of text.split("\n")) {
    lineNo++;
    if (line.length <= LONG_LINE) continue;
    let covered = 0;
    for (const m of line.matchAll(escape)) covered += m[0].length;
    if (covered / line.length > ESCAPE_RATIO) { obfuscated = { key: "escape sequences", line: lineNo, count: 1 }; break; }
  }
  if (!obfuscated) {
    const blob = new RegExp(`[A-Za-z0-9+/]{${BASE64_RUN + 1},}`).exec(text);
    if (blob) obfuscated = { key: "base64-like blob over 20 KB", line: lineAt(starts, blob.index), count: 1 };
  }
  if (obfuscated) flags.push({ code: "obfuscated", items: [obfuscated] });
  const allowed = new Set();
  for (const origin of networkOrigins) {
    try { allowed.add(new URL(origin).origin); } catch { allowed.add(origin); }
  }
  const undeclared = new Map();
  for (const m of text.matchAll(/https:\/\/[^\s"'`<>()\\{}^|[\]]+/g)) {
    let url;
    try { url = new URL(m[0]); } catch { continue; }
    if (!/^[a-z0-9-]+(\.[a-z0-9-]+)+$/i.test(url.hostname) && url.hostname !== "localhost") continue;
    if (IGNORED_HOSTS.has(url.hostname) || allowed.has(url.origin)) continue;
    const seen = undeclared.get(url.origin);
    if (seen) seen.count++;
    else undeclared.set(url.origin, { key: url.origin, line: lineAt(starts, m.index), count: 1 });
  }
  if (undeclared.size) flags.push({ code: "undeclared-origin", items: [...undeclared.values()] });
  if (bytes > SIZE_LIMIT_BYTES) flags.push({ code: "size", items: [{ key: `plugin.js is ${(bytes / 1024 / 1024).toFixed(2)} MiB`, line: 1, count: 1 }] });
  return flags;
}

// ── The checks ──────────────────────────────────────────────────────────────────────────────────────────────────

/**
 * Every violation in one plugin: [{ rule, key, line, file }], key being the offending item (a token, a colour, a
 * service …) and line where it is (in plugin.js unless file says otherwise). problems lists mistakes in the plugin's
 * declared exceptions, which are not ratcheted.
 */
export function checkPlugin({ folder, manifest, code, sources = {} }, { exceptions = {}, buzzVersions = [] } = {}) {
  const violations = [];
  const problems = [];
  const starts = lineStarts(code);
  const add = (rule, key, index = 0, file = "plugin.js") => violations.push({ rule, key: String(key), line: file === "plugin.js" ? lineAt(starts, index) : index, file });
  const id = typeof manifest?.id === "string" ? manifest.id : "";
  const artwork = exceptions.artwork ?? { names: [], classes: [] };
  const artworkNames = new Set(artwork.names ?? []);
  const artworkClasses = new Set(artwork.classes ?? []);

  // Manifest.
  for (const problem of manifestProblems(manifest, "manifest.json")) add("manifest-limits", problem);
  if (!CATEGORIES.includes(manifest?.discovery?.category)) add("manifest-category", manifest?.discovery?.category === undefined ? "no discovery.category" : `category ${manifest.discovery.category}`);
  if (manifest && "minBuzzVersion" in manifest) {
    const older = buzzVersions.filter((version) => versionBefore(version, MIN_BUZZ_VERSION_SINCE));
    if (older.length) add("min-buzz-version", `minBuzzVersion with ${older.join(", ")} supported`);
  }
  const host = manifest?.host ?? {};
  const grants = [...(host.commands ?? []).map((g) => ["command", g]), ...(host.processes ?? []).map((g) => ["process", g])];
  for (const [kind, grant] of grants) {
    const program = String(grant?.program ?? "").split("/").pop();
    const args = Array.isArray(grant?.args) ? grant.args : [];
    if (SHELLS.has(program) || args.includes("-c") || args.includes("-e")) add("grant-shell", `${kind} ${grant?.id}: ${program}${args.includes("-c") ? " -c" : ""}`);
  }

  // Block's directory audit.
  for (const flag of blockAuditFlags(code, Array.isArray(host.networkOrigins) ? host.networkOrigins : [])) {
    for (const item of flag.items) for (let i = 0; i < item.count; i++) violations.push({ rule: `block-${flag.code}`, key: item.key, line: item.line, file: "plugin.js" });
  }

  // Readable source: plugin.js, and src/ of a TypeScript plugin.
  for (const [file, text] of [["plugin.js", code], ...Object.entries(sources)]) {
    text.split("\n").forEach((line, i) => {
      if (line.length <= LONG_CODE_LINE || /^\s*export\s*\{/.test(line)) return;
      // Strings, data: URIs and SVG path data are content, not code.
      const codeOnly = line.replace(/"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'|`(?:[^`\\]|\\.)*`/g, '""').replace(/data:[\w/+.-]+;base64,[A-Za-z0-9+/=]+/g, "data:");
      if (codeOnly.length > LONG_CODE_LINE) violations.push({ rule: "readable-source", key: `${file}: minified line`, line: i + 1, file });
    });
    for (const m of text.matchAll(/@license React\b/g)) violations.push({ rule: "readable-source", key: `${file}: React's own bundle (@license React)`, line: lineAt(lineStarts(text), m.index), file });
  }

  let ast;
  try {
    ast = parseAst(code);
  } catch (error) {
    problems.push(`plugin.js does not parse: ${error.message}`);
    return { violations, problems };
  }

  // Constants, for strings built from them (enrich's ":root:root:root:root" prefix, storage keys).
  // Module-level only: a local `key` in one function says nothing about another's.
  const consts = new Map();
  for (const statement of ast.body) {
    const declaration = statement.type === "ExportNamedDeclaration" ? statement.declaration : statement;
    if (declaration?.type !== "VariableDeclaration") continue;
    for (const node of declaration.declarations) {
      if (node.id?.type !== "Identifier" || !node.init) continue;
      // Object.freeze({ … }) is the object itself.
      let init = unwrap(node.init);
      if (init.type === "CallExpression" && propName(init.callee) === "freeze" && init.arguments[0]?.type === "ObjectExpression") init = init.arguments[0];
      if (["Literal", "TemplateLiteral", "BinaryExpression", "Identifier", "ObjectExpression"].includes(init.type)) consts.set(node.id.name, consts.has(node.id.name) ? null : init);
    }
  }
  const str = (node) => stringValue(node, consts);

  // Pass 1: what the plugin sets itself (its own classes and data attributes), inject, declarations.
  const ownClasses = new Set();
  const ownData = new Set();
  const declared = new Set();
  let injectList = null;
  let injectIndex = 0;
  walk(ast, (node, parent, key) => {
    if (node.type === "VariableDeclarator" && node.id?.type === "Identifier") {
      declared.add(node.id.name);
      if (node.id.name === "inject" && unwrap(node.init)?.type === "ArrayExpression") {
        injectList = unwrap(node.init).elements.map((element) => str(element)).filter((name) => typeof name === "string");
        injectIndex = node.start;
      }
    }
    if (node.type === "FunctionDeclaration" && node.id?.name) declared.add(node.id.name);
    if (node.type === "Property" && (propNameOfKey(node) === "className" || propNameOfKey(node) === "class")) {
      const value = str(node.value);
      if (value) for (const name of value.split(/\s+/)) if (name && !name.includes(UNKNOWN)) ownClasses.add(name);
      walk(node.value, (inner) => { if (inner.type === "Literal" && typeof inner.value === "string") for (const name of inner.value.split(/\s+/)) if (name) ownClasses.add(name); });
    }
    if (node.type === "Literal" && typeof node.value === "string" && /^data-[\w-]+$/.test(node.value) && parent?.type === "Property" && key === "key") ownData.add(node.value);
    if (node.type === "CallExpression") {
      const method = propName(node.callee);
      const first = node.arguments[0] && str(node.arguments[0]);
      if ((method === "setAttribute" || method === "toggleAttribute") && first?.startsWith("data-")) ownData.add(first);
      if (method === "add" && propName(unwrap(node.callee).object) === "classList") for (const arg of node.arguments) { const v = str(arg); if (v) ownClasses.add(v); }
    }
    if (node.type === "AssignmentExpression" && unwrap(node.left)?.type === "MemberExpression" && propName(unwrap(node.left).object) === "dataset") {
      ownData.add(`data-${propName(node.left).replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)}`);
    }
    if (node.type === "Literal" && typeof node.value === "string") for (const m of node.value.matchAll(/\b(data-[\w-]+)=/g)) ownData.add(m[1]);
  });
  const ownClass = (name) => name.startsWith("el-") || DOCUMENTED_CLASSES.has(name) || (ownClasses.has(name) && !HOST_CLASS.test(name));
  const ownAttribute = (name) => name.startsWith("data-el-") || name === "data-navigation-unread" || (ownData.has(name) && !new RegExp(HOST_DATA.source).test(name));

  for (const name of artworkNames) if (!declared.has(name)) problems.push(`shared/buzz-standards-exceptions.json: artwork name ${name} is no longer declared in ${folder}/plugin.js`);
  const usedArtworkClasses = new Set();

  // Pass 2: the rules over code.
  const usedServices = new Map();
  walk(ast, (node, parent, key, names, fn) => {
    // Services: ctx.X and ctx.reflect.get("x").
    if (node.type === "MemberExpression" && isIdent(node.object, "ctx")) {
      const name = propName(node);
      if (name === null) add("optional-service", "ctx[<expression>]", node.start);
      else if (!CONTEXT_MEMBERS.has(name)) { if (!usedServices.has(name)) usedServices.set(name, node.start); }
    }
    if (node.type === "CallExpression") {
      const callee = unwrap(node.callee);
      const method = propName(callee);
      const object = callee?.type === "MemberExpression" ? unwrap(callee.object) : null;
      const first = node.arguments[0] ? str(node.arguments[0]) : null;
      if (method === "get" && propName(object) === "reflect") {
        if (first === null || first.includes(UNKNOWN)) add("optional-service", "reflect.get(<expression>)", node.start);
        else if (!OPTIONAL_SERVICES.has(first)) add("optional-service", `reflect.get("${first}")`, node.start);
      }
      // DOM queries into Buzz.
      // Not inside a <template>'s parsed content (unfurl reads an embed's markup that way).
      if (QUERY_METHODS.has(method) && first !== null && propName(object) !== "content") {
        const foreign = [...classesOf(first).filter((c) => !ownClass(c)).map((c) => `.${c}`), ...dataAttributesOf(first).filter((a) => !ownAttribute(a)).map((a) => `[${a}]`)];
        if (/^\s*(nav|aside|main|header|body|html)\b/.test(first)) foreign.push(first.trim().split(/[\s[.]/)[0]);
        for (const item of foreign) add("host-dom", `${method}(${item})`, node.start);
      }
      if (method === "getComputedStyle" || isIdent(callee, "getComputedStyle")) {
        const target = node.arguments[0];
        if (isDocumentPart(target, "documentElement") || isDocumentPart(target, "body")) add("host-dom", `getComputedStyle(document.${propName(target)})`, node.start);
      }
      if (method === "observe" && (isDocumentPart(node.arguments[0], "body") || isDocumentPart(node.arguments[0], "documentElement") || isDocument(node.arguments[0]))) {
        add("host-dom", `observe(document${propName(node.arguments[0]) ? `.${propName(node.arguments[0])}` : ""})`, node.start);
      }
      // Overlays.
      if (BODY_INSERT.has(method) && isDocumentPart(object, "body")) add("overlays", `document.body.${method}`, node.start);
      if (method === "showModal") add("overlays", "showModal()", node.start);
      // Elements: raw controls and <style> in render.
      const isCreate = method === "createElement" || isIdent(callee, "h") || isIdent(callee, "createElement") || isIdent(callee, "jsx") || isIdent(callee, "jsxs");
      if (isCreate && first !== null) {
        // A plain control is the fallback the guide asks for when the function drawing it also draws ui's control.
        if (RAW_CONTROLS.has(first) && !(fn && UI_CONTROL.test(code.slice(fn.start, fn.end)))) add("host-controls", `<${first}>`, node.start);
        if (first === "style" && !isDomDocument(object)) add("style-in-render", "<style> rendered by a component", node.start);
      }
      // Storage keys.
      if ((method === "getItem" || method === "setItem" || method === "removeItem") && node.arguments[0]) {
        const storageKey = str(node.arguments[0]);
        if (storageKey !== null) {
          const shown = storageKey.replaceAll(UNKNOWN, "*");
          const ok = (id && (storageKey.startsWith(`${id}.`) || storageKey.startsWith(`${id}:`))) || SHARED_STORAGE.some((shared) => storageKey === shared || (shared.endsWith(":") && storageKey.startsWith(shared)));
          if (!ok) add("storage-keys", shown, node.start);
        }
      }
      // Agent tools.
      if (method === "addTool" && unwrap(node.arguments[0])?.type === "ObjectExpression") {
        const props = new Map(unwrap(node.arguments[0]).properties.filter((p) => p.type === "Property").map((p) => [propNameOfKey(p), p.value]));
        const name = props.has("name") ? str(props.get("name")) : null;
        const prefix = `${id.split(".").pop().replaceAll("-", "_")}_`;
        if (name !== null && !name.includes(UNKNOWN) && (!/^[a-z][a-z0-9_]{0,63}$/.test(name) || !name.startsWith(prefix))) add("agent-tools", `${name}: not ${prefix}… matching /^[a-z][a-z0-9_]{0,63}$/`, node.start);
        const schema = unwrap(props.get("inputSchema"));
        if (schema?.type === "ObjectExpression") {
          const type = schema.properties.find((p) => p.type === "Property" && propNameOfKey(p) === "type");
          if (type && str(type.value) !== "object") add("agent-tools", `${name}: inputSchema.type is not "object"`, node.start);
        }
      }
      if (method === "addInstructions" && node.arguments[0]) {
        // addInstructions({ id, text }), or the text itself.
        const arg = unwrap(node.arguments[0]);
        const textNode = arg.type === "ObjectExpression" ? arg.properties.find((p) => p.type === "Property" && propNameOfKey(p) === "text")?.value : arg;
        const text = textNode ? str(textNode) : null;
        if (text !== null && text.length > INSTRUCTIONS_LIMIT) add("agent-instructions", `addInstructions over ${INSTRUCTIONS_LIMIT} characters`, node.start);
      }
    }
    // Globals that reach into Buzz.
    if (node.type === "MemberExpression" && isGlobalObject(node.object)) {
      const name = propName(node);
      if (name?.startsWith("__")) add("undocumented-global", name, node.start);
    }
    if (node.type === "Identifier" && /^__TAURI/.test(node.name) && !(parent?.type === "MemberExpression" && key === "property" && isGlobalObject(parent.object))) add("undocumented-global", node.name, node.start);
    if (node.type === "Literal" && typeof node.value === "string" && /^__TAURI/.test(node.value) && !(parent?.type === "MemberExpression" && isGlobalObject(parent.object))) add("undocumented-global", node.value, node.start);
    // Clipboard.
    if (node.type === "MemberExpression" && propName(node) === "clipboard" && (isIdent(node.object, "navigator") || propName(node.object) === "navigator")) {
      if (!code.slice(Math.max(0, node.start - 600), node.start).includes("writeClipboardText")) add("clipboard", "navigator.clipboard", node.start);
    }
    // Buzz's root element and markers.
    if (node.type === "MemberExpression" && isDocumentPart(node.object, "documentElement")) {
      const name = propName(node);
      const own = parent?.type === "CallExpression" && key === "callee" && /^data-el-/.test(str(parent.arguments[0]) ?? "");
      if (["dataset", "getAttribute", "hasAttribute", "classList", "className", "attributes", "style"].includes(name) && !own) add("host-dom", `document.documentElement.${name}`, node.start);
    }
    if (node.type === "MemberExpression" && propName(node.object) === "dataset" && HOST_DATASET.has(propName(node))) add("host-markers", `dataset.${propName(node)}`, node.start);
    if (node.type === "CallExpression" && ["contains", "toggle", "add"].includes(propName(node.callee)) && propName(unwrap(node.callee).object) === "classList") {
      for (const arg of node.arguments) { const v = str(arg); if (v && HOST_CLASS.test(v) && !DOCUMENTED_CLASSES.has(v)) add("host-classes", v, node.start); }
    }
    // Strings: tokens, colours, markers, classes, fonts, CSS.
    if ((node.type === "Literal" && typeof node.value === "string") || node.type === "TemplateLiteral") {
      if (parent?.type === "BinaryExpression" && parent.operator === "+") return;
      if (parent?.type === "TemplateLiteral") return;
      const value = str(node);
      if (value === null) return;
      checkString(value, node, parent, key, names);
    }
    if (node.type === "BinaryExpression" && node.operator === "+" && !(parent?.type === "BinaryExpression" && parent.operator === "+")) {
      const value = str(node);
      if (value !== null && value.replaceAll(UNKNOWN, "").length) checkString(value, node, parent, key, names);
    }
  });

  function checkString(value, node, parent, key, names) {
    const at = node.start;
    const inArtwork = names.some((name) => artworkNames.has(name));
    const propertyKey = parent?.type === "Property" && key === "key";
    const propertyName = parent?.type === "Property" && key === "value" ? propNameOfKey(parent) : null;
    if (propertyKey) {
      if (value.startsWith("--") && !OWN_PROPERTY.test(value)) add("tokens", `defines ${value}`, at);
      if (new RegExp(`^${HOST_DATA.source}$`).test(value) && value !== "data-navigation-unread") add("host-markers", value, at);
      return;
    }
    // Every var(--x) anywhere (stylesheets, inline styles, markup).
    for (const m of value.matchAll(/var\(\s*(--[\w-]+)/g)) if (!coreTokenSet().has(m[1]) && !OWN_PROPERTY.test(m[1])) add("tokens", m[1], at);
    if (propertyName === "className" || propertyName === "class") {
      for (const name of value.split(/\s+/)) if (HOST_CLASS.test(name) && !DOCUMENTED_CLASSES.has(name)) add("host-classes", name, at);
    }
    if (/^(fontFamily|font)$/.test(propertyName ?? "")) checkFontValue(propertyName === "font" ? "font" : "font-family", value, at);
    if (propertyName === "position" && value.trim() === "fixed") add("overlays", "position: fixed", at);
    if (looksLikeCss(value)) { checkCss(value, at, inArtwork); return; }
    // Colours in inline styles, SVG attributes and colour lists.
    if (!inArtwork) {
      const bare = withoutFallbacks(value);
      if (WHOLE_COLOUR.test(bare) || (COLOUR_PROPS.test(propertyName ?? "") && COLOUR.test(bare))) for (const m of bare.matchAll(COLOUR)) add("colours", m[0].toLowerCase(), at);
      else if (COLOUR_PROPS.test(propertyName ?? "")) for (const m of bare.replace(/var\([^()]*\)/g, "").matchAll(NAMED_COLOUR)) add("colours", m[1].toLowerCase(), at);
      else for (const m of bare.matchAll(/\b(?:fill|stroke|stop-color|color)=["']\s*(#[0-9a-f]{3,8}\b|(?:rgba?|hsla?)\()/gi)) add("colours", m[1].toLowerCase(), at);
      COLOUR.lastIndex = 0;
    }
    for (const m of value.matchAll(HOST_DATA)) if (m[0] !== "data-navigation-unread") add("host-markers", m[0], at);
    if (/data:(?:font\/|application\/(?:x-)?font)/.test(value)) add("fonts", "embedded font (data:font)", at);
  }

  function checkFontValue(property, value, at) {
    // A core token's fallback is gone; any other var() falls back to what follows its name.
    const bare = withoutFallbacks(value).replace(/var\(\s*--[\w-]+\s*(?:,\s*([^()]*))?\)/g, (_, fallback) => ` ${fallback ?? ""} `).trim();
    if (property === "font-family") {
      if (bare && !/^(inherit|initial|unset|revert|revert-layer)$/i.test(bare)) add("fonts", `font-family: ${bare}`, at);
      return;
    }
    // font shorthand: what is left after style, weight, size and line-height is the family.
    const family = bare
      .replace(/\b(normal|italic|oblique|bold|bolder|lighter|small-caps|inherit|initial|unset|[1-9]00)\b/gi, " ")
      .replace(/(^|\s)\.?\d[\d.]*(px|rem|em|%|pt|ch)?\s*(\/\s*\.?\d[\d.]*(px|rem|em|%)?)?(?=\s|$)/gi, " ")
      .replace(/(^|\s)\/\s*\.?\d[\d.]*(px|rem|em|%)?(?=\s|$)/gi, " ")
      .replace(/^[\s,/]+|[\s,/]+$/g, "");
    if (family) add("fonts", `font: ${family}`, at);
  }

  function checkCss(text, at, inArtwork) {
    let rootNode;
    try { rootNode = postcss.parse(stripComments(text).replaceAll(UNKNOWN, "__dynamic__")); } catch { return; }
    rootNode.walkAtRules((rule) => {
      if (rule.name === "font-face") {
        const family = rule.nodes?.find((d) => d.type === "decl" && d.prop === "font-family")?.value ?? "?";
        add("fonts", `@font-face ${family.replace(/["']/g, "")}`, at);
      }
      if (/keyframes$/.test(rule.name) && !/^el-|__dynamic__/.test(rule.params.trim())) add("scoped-styles", `@keyframes ${rule.params.trim()}`, at);
      if (rule.name === "import") add("scoped-styles", `@import ${rule.params}`, at);
    });
    rootNode.walkRules((rule) => {
      if (rule.parent?.type === "atrule" && (/keyframes$/.test(rule.parent.name) || rule.parent.name === "font-face")) return;
      const selectors = selectorList(rule.selector);
      const artworkRule = inArtwork || selectors.some((s) => classesOf(s).some((c) => { if (artworkClasses.has(c)) { usedArtworkClasses.add(c); return true; } return false; }));
      for (const selector of selectors) {
        if (!scopedSelector(selector.replaceAll("__dynamic__", UNKNOWN))) add("scoped-styles", selector.replace(/\s+/g, " ").slice(0, 160), at);
        for (const c of classesOf(selector)) if (HOST_CLASS.test(c) && !DOCUMENTED_CLASSES.has(c)) add(c === "dark" ? "host-markers" : "host-classes", c === "dark" ? ".dark" : c, at);
        for (const m of selector.matchAll(HOST_DATA)) add("host-markers", m[0], at);
      }
      for (const decl of rule.nodes ?? []) {
        if (decl.type !== "decl") continue;
        if (decl.prop.startsWith("--") && !OWN_PROPERTY.test(decl.prop)) add("tokens", `defines ${decl.prop}`, at);
        // Our own font property (--el-font-ui: "Inter", …) is a font-family by another name.
        if (decl.prop === "font-family" || decl.prop === "font") checkFontValue(decl.prop, decl.value, at);
        else if (/^--el-.*font/.test(decl.prop)) checkFontValue("font-family", decl.value, at);
        if (decl.prop === "position" && decl.value.trim() === "fixed") add("overlays", "position: fixed", at);
        if (!artworkRule) {
          const value = withoutFallbacks(decl.value);
          for (const m of value.matchAll(COLOUR)) add("colours", m[0].toLowerCase(), at);
          if (CSS_COLOUR_PROPERTY.test(decl.prop)) for (const m of value.replace(/var\([^()]*\)/g, "").matchAll(NAMED_COLOUR)) add("colours", m[1].toLowerCase(), at);
        }
      }
    });
  }

  // inject against use.
  const inject = injectList ?? [];
  for (const [name, at] of usedServices) {
    if (OPTIONAL_SERVICES.has(name)) add("optional-service", `ctx.${name}`, at);
    else if (!CORE_SERVICES.has(name)) add("internal-service", `ctx.${name}`, at);
    else if (!inject.includes(name)) add("inject-undeclared", name, at);
  }
  // ctx[name] (itself a violation) may use any service, so nothing counts as unused beside it.
  const dynamicAccess = violations.some((v) => v.rule === "optional-service" && v.key === "ctx[<expression>]");
  for (const name of inject) {
    if (OPTIONAL_SERVICES.has(name)) add("optional-service", `inject lists ${name}`, injectIndex);
    else if (name !== "react" && !usedServices.has(name) && !dynamicAccess) add("inject-unused", name, injectIndex);
  }
  // Grants used.
  const literals = new Set();
  walk(ast, (node) => { if (node.type === "Literal" && typeof node.value === "string") literals.add(node.value); });
  for (const [kind, grant] of grants) if (grant?.id && !literals.has(grant.id)) add("grant-unused", `${kind} ${grant.id}`);
  for (const origin of host.networkOrigins ?? []) {
    let hostname = origin;
    try { hostname = new URL(origin).hostname; } catch {}
    if (!code.includes(origin) && !code.includes(hostname)) add("grant-unused", `networkOrigin ${origin}`);
  }
  for (const name of artworkClasses) if (!usedArtworkClasses.has(name)) problems.push(`shared/buzz-standards-exceptions.json: artwork class ${name} styles nothing in ${folder}/plugin.js`);
  return { violations, problems };
}

function propNameOfKey(property) {
  if (property.computed) return null;
  if (property.key?.type === "Identifier") return property.key.name;
  if (property.key?.type === "Literal") return String(property.key.value);
  return null;
}

// ── The ratchet ─────────────────────────────────────────────────────────────────────────────────────────────────

/** Violations as the baseline records them: { rule: { key: count } }, rules and keys sorted. */
export function tally(violations) {
  const out = {};
  for (const { rule, key } of violations) {
    out[rule] ??= {};
    out[rule][key] = (out[rule][key] ?? 0) + 1;
  }
  return Object.fromEntries(Object.keys(out).sort().map((rule) => [rule, Object.fromEntries(Object.keys(out[rule]).sort().map((key) => [key, out[rule][key]]))]));
}

/**
 * A plugin's violations against its baseline: added (beyond the baseline: fails) and fixed (baseline entries no
 * longer needed: fails until the baseline is lowered). Each is [{ rule, key, count, places }].
 */
export function compareToBaseline(violations, baseline = {}) {
  const current = tally(violations);
  const added = [];
  const fixed = [];
  for (const rule of new Set([...Object.keys(current), ...Object.keys(baseline)])) {
    const now = current[rule] ?? {};
    const before = baseline[rule] ?? {};
    for (const key of new Set([...Object.keys(now), ...Object.keys(before)])) {
      const diff = (now[key] ?? 0) - (before[key] ?? 0);
      const places = violations.filter((v) => v.rule === rule && v.key === key).map((v) => `${v.file}:${v.line}`);
      if (diff > 0) added.push({ rule, key, count: diff, places });
      else if (diff < 0) fixed.push({ rule, key, count: -diff, places });
    }
  }
  return { added, fixed };
}

const cite = (rule) => {
  const r = RULES[rule];
  const where = r.source.split(", ").map((part) => { const [doc, line] = part.split(":"); return `${SOURCES[doc] ?? doc}${line ? `:${line}` : ""}`; }).join("; ");
  return `${r.title}. Block: "${r.quote}" (${where}). Fix: ${r.fix}`;
};

/** The failure text for one plugin, or "" when it matches its baseline. */
export function ratchetMessage(folder, { added, fixed }) {
  const lines = [];
  if (added.length) {
    lines.push(`${folder}: ${added.reduce((n, a) => n + a.count, 0)} new violation(s) of Block's standards for Buzz plugins:`);
    for (const rule of [...new Set(added.map((a) => a.rule))]) {
      lines.push(`  [${rule}] ${cite(rule)}`);
      for (const a of added.filter((x) => x.rule === rule)) lines.push(`    - ${a.key}${a.count > 1 ? ` (${a.count} more than the baseline)` : ""}  at ${a.places.slice(0, 4).join(", ")}${a.places.length > 4 ? " …" : ""}`);
    }
  }
  if (fixed.length) {
    lines.push(`${folder}: fixed, so lower shared/buzz-standards-baseline.json (npm run standards -- --update):`);
    for (const f of fixed) lines.push(`  [${f.rule}] ${f.key}: ${f.count} fewer than the baseline`);
  }
  return lines.join("\n");
}

/** Every folder's result: [{ folder, violations, problems, added, fixed }]. */
export function checkAll(base = root, { baseline = readBaseline(), exceptions = readExceptions(), buzzVersions = readBuzzVersions(base) } = {}) {
  return pluginFolders(base).map((folder) => {
    const { violations, problems } = checkPlugin(readPlugin(folder, base), { exceptions: exceptions[folder] ?? {}, buzzVersions });
    return { folder, violations, problems, ...compareToBaseline(violations, baseline[folder] ?? {}) };
  });
}

/** The baseline file's text for these results. */
export function baselineText(results) {
  const plugins = Object.fromEntries(results.filter((r) => r.violations.length).map((r) => [r.folder, tally(r.violations)]));
  return `${JSON.stringify({
    note: "Known violations of Block's standards for Buzz plugins, per plugin, rule and item (count), from before scripts/buzz-standards.mjs enforced them. It may only shrink: npm run standards fails on anything beyond it and on entries no longer needed; npm run standards -- --update lowers it after a fix and refuses while anything is new. A plugin missing here is fully enforced.",
    plugins,
  }, null, 2)}\n`;
}

/** The per-plugin table npm run standards prints. */
export function reportTable(results) {
  const rows = results.map((r) => {
    const counts = tally(r.violations);
    const parts = Object.entries(counts).map(([rule, keys]) => `${rule} ${Object.values(keys).reduce((a, b) => a + b, 0)}`);
    const status = r.problems.length ? "exceptions file wrong" : r.added.length ? "NEW violations" : r.fixed.length ? "fixed: lower baseline" : r.violations.length ? "at baseline" : "fully enforced";
    return [r.folder, String(r.violations.length), status, parts.join(", ") || "-"];
  });
  const head = ["plugin", "remaining", "status", "violations by rule"];
  const width = head.map((h, i) => Math.max(h.length, ...rows.map((row) => row[i].length)));
  const width3 = width.slice(0, 3);
  const line = (row) => `| ${row.slice(0, 3).map((cell, i) => cell.padEnd(width3[i])).join(" | ")} | ${row[3]} |`;
  return [line(head), `|${width3.map((w) => "-".repeat(w + 2)).join("|")}|---|`, ...rows.map(line)].join("\n");
}

async function main(args) {
  const results = checkAll();
  const only = args.filter((a) => !a.startsWith("--"));
  const shown = only.length ? results.filter((r) => only.includes(r.folder)) : results;
  console.log("Block's standards for Buzz plugins (scripts/buzz-standards.mjs); baseline shared/buzz-standards-baseline.json\n");
  console.log(reportTable(shown));
  if (args.includes("--details")) {
    for (const r of shown) {
      if (!r.violations.length) continue;
      console.log(`\n${r.folder}`);
      for (const [rule, keys] of Object.entries(tally(r.violations))) console.log(`  ${rule}: ${Object.entries(keys).map(([k, n]) => (n > 1 ? `${k} ×${n}` : k)).join("; ")}`);
    }
  }
  const problems = results.flatMap((r) => r.problems);
  const failing = results.filter((r) => r.added.length || r.fixed.length);
  if (args.includes("--update")) {
    if (problems.length || results.some((r) => r.added.length)) {
      console.error("\nRefusing to update the baseline: it only shrinks. Fix these first:");
      for (const p of problems) console.error(p);
      for (const r of results) if (r.added.length) console.error(ratchetMessage(r.folder, { added: r.added, fixed: [] }));
      process.exit(1);
    }
    writeFileSync(BASELINE_FILE, baselineText(results));
    console.log(`\nWrote ${relative(root, BASELINE_FILE)}${failing.length ? ` (lowered for ${failing.map((r) => r.folder).join(", ")})` : " (unchanged)"}.`);
    return;
  }
  for (const p of problems) console.error(`\n${p}`);
  for (const r of failing) console.error(`\n${ratchetMessage(r.folder, r)}`);
  if (problems.length || failing.length) process.exit(1);
  console.log("\nEvery plugin is at or under its baseline.");
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await main(process.argv.slice(2));

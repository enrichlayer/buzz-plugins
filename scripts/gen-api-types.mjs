#!/usr/bin/env node
// Writes enrich/src/api-types.ts, the TypeScript types of the Enrich Layer v3 responses Enrich reads, from the v3
// OpenAPI spec (kept in Enrich Layer's website repository, not here):
//   npm run gen:api-types -- <path to enrichlayer-v3.openapi.json>
// Enrich Layer's legal rule (scripts/publish-enrich.mjs FORBIDDEN_TERMS) applies to the generated file: a property
// whose name has a forbidden word (split at camelCase and _ / -) is left out, and the object that had it gets an
// index signature instead (`[network: string]: ...`, as a network-keyed map); a const or enum value with one becomes
// `string`. Descriptions are not copied. The publish check reads the result like any published file.
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { FORBIDDEN_TERMS, hasForbiddenTerm } from "./publish-enrich.mjs";

/** The responses typed, by path: [type name, path]. */
export const RESPONSES = [
  ["PersonResponse", "/v3/person"],
  ["CompanyResponse", "/v3/company"],
  ["CompanySearchResponse", "/v3/company/search"],
  ["CompanyLogoResponse", "/v3/company/logo"],
];

/**
 * Whether a property name contains a forbidden word anywhere: every run of its letters and digits, lower case, is
 * compared whole and by each substring (so a camelCase or run-together spelling is caught too).
 */
export function forbiddenName(name, terms = FORBIDDEN_TERMS) {
  const text = name.toLowerCase().replace(/[^a-z0-9]/g, "");
  for (let start = 0; start < text.length; start++)
    for (let end = start + 2; end <= text.length; end++) if (hasForbiddenTerm(text.slice(start, end), terms)) return true;
  return false;
}

const IDENT = /^[A-Za-z_$][\w$]*$/;
const key = (name) => (IDENT.test(name) ? name : JSON.stringify(name));
const union = (types) => [...new Set(types)].join(" | ") || "unknown";

/** The TypeScript type of a JSON schema, at indent. resolve($ref) returns the schema it names. */
export function typeOf(schema, resolve, indent = "", terms = FORBIDDEN_TERMS) {
  if (!schema || typeof schema !== "object") return "unknown";
  if (schema.$ref) return typeOf(resolve(schema.$ref), resolve, indent, terms);
  const variants = schema.anyOf ?? schema.oneOf;
  if (variants) return union(variants.map((s) => typeOf(s, resolve, indent, terms)));
  if ("const" in schema) return typeof schema.const === "string" && hasForbiddenTerm(schema.const, terms) ? "string" : JSON.stringify(schema.const);
  if (Array.isArray(schema.enum)) return schema.enum.some((v) => typeof v === "string" && hasForbiddenTerm(v, terms)) ? "string" : union(schema.enum.map((v) => JSON.stringify(v)));
  if (Array.isArray(schema.type)) return union(schema.type.map((type) => typeOf({ ...schema, type }, resolve, indent, terms)));
  switch (schema.type) {
    case "string": return "string";
    case "integer": case "number": return "number";
    case "boolean": return "boolean";
    case "null": return "null";
    case "array": return `Array<${typeOf(schema.items, resolve, indent, terms)}>`;
    case "object": case undefined: {
      if (!schema.properties && !schema.additionalProperties) return schema.type ? "Record<string, unknown>" : "unknown";
      const required = new Set(schema.required ?? []);
      const inner = `${indent}  `;
      const lines = [];
      const types = [];
      let dropped = false;
      for (const [name, property] of Object.entries(schema.properties ?? {})) {
        const type = typeOf(property, resolve, inner, terms);
        types.push(type);
        if (forbiddenName(name, terms)) { dropped = true; continue; }
        lines.push(`${inner}${key(name)}${required.has(name) ? "" : "?"}: ${type};`);
      }
      const extra = schema.additionalProperties && typeof schema.additionalProperties === "object" ? typeOf(schema.additionalProperties, resolve, inner, terms) : schema.additionalProperties === true ? "unknown" : null;
      if (dropped || extra) {
        // A left-out property stays readable by name; the signature's type covers every declared property too.
        lines.push(`${inner}[${dropped ? "network" : "key"}: string]: ${union([...(extra ? [extra] : []), ...types])};`);
      }
      return lines.length ? `{\n${lines.join("\n")}\n${indent}}` : "Record<string, never>";
    }
    default: return "unknown";
  }
}

/** The generated file's text for spec (the parsed OpenAPI document). */
export function apiTypes(spec, terms = FORBIDDEN_TERMS) {
  const resolve = (ref) => ref.replace(/^#\//, "").split("/").reduce((node, part) => node?.[part.replace(/~1/g, "/").replace(/~0/g, "~")], spec);
  const blocks = RESPONSES.map(([name, path]) => {
    const schema = spec.paths?.[path]?.get?.responses?.["200"]?.content?.["application/json"]?.schema;
    if (!schema) throw new Error(`${path}: no 200 application/json response in the spec`);
    return `/** GET ${path}: the 200 response. */\nexport type ${name} = ${typeOf(schema, resolve, "", terms)};`;
  });
  const error = spec.components?.schemas?.Error;
  if (error) blocks.push(`/** Every error response's body. */\nexport type ApiErrorBody = ${typeOf(error, resolve, "", terms)};`);
  return [
    "// Generated by `npm run gen:api-types -- <enrichlayer-v3.openapi.json>` (scripts/gen-api-types.mjs). Do not edit.",
    `// Enrich Layer API v3 (OpenAPI ${spec.info?.version ?? "?"}): the responses Enrich reads, without the properties`,
    "// Enrich Layer's legal rule keeps out of published files (an index signature reads them by name instead).",
    "",
    ...blocks.flatMap((block) => [block, ""]),
  ].join("\n");
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const specPath = process.argv[2];
  if (!specPath) { console.error("Usage: npm run gen:api-types -- <path to enrichlayer-v3.openapi.json>"); process.exit(1); }
  const out = fileURLToPath(new URL("../enrich/src/api-types.ts", import.meta.url));
  const text = apiTypes(JSON.parse(readFileSync(specPath, "utf8")));
  if (hasForbiddenTerm(text)) { console.error("The generated types still name a forbidden term: nothing written."); process.exit(1); }
  writeFileSync(out, text);
  console.log(`Wrote enrich/src/api-types.ts from ${specPath}.`);
}

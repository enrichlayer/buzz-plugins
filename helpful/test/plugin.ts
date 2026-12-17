// The built plugin.js, which the tests exercise, typed from the source it is built from (src/index.tsx) and the
// version block the build puts first.
import type * as Source from "../src/index.tsx";

export type Plugin = typeof Source & Readonly<{ VERSION: string }>;

// plugin.js has no types of its own: a path import keeps TypeScript off it, and this annotation types what it exports.
const plugin: Plugin = await import(new URL("../plugin.js", import.meta.url).href);

export const { answerMarker, apply, inject, VERSION } = plugin;

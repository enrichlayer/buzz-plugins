/*!
MIT License

Copyright (c) 2026 Enrich Layer

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
*/
// Enrich Layer theme for stock Buzz 1.0 (plugin API v1, TypeScript source in src/, built into plugin.js).
//
// Buzz has no theme contribution API yet. This is deliberately a scoped token
// override, not a second theme provider. By default Dark mode gets Enrich Layer
// neutrals, status colors, a pink focus ring and the sage accent. "Buzz default"
// overrides nothing, so Buzz's own scheme shows in Light and Dark.
//
// Modules: constants (attribute names, storage keys, the page's identity), palette (tokens and saved theme colors),
// coverage (the host's tokens), preferences (saved choices), sidebar (entry colors on Buzz's sidebar markup), syntax
// (code-block highlighting), styles (fixed rules), font (the embedded Inter font and its license), apply (registration,
// the stylesheet's lifecycle, and the Settings card and Appearance page it draws).

export const inject = ["react", "settingsCards", "pages", "conversation", "relay", "navigation"];

export { APPEARANCE_PAGE_ID, MAX_SIDEBAR_ENTRIES } from "./constants";
export { BUZZ_PALETTE, ACCENT_CHOICES, parseAccent, THEME_COLOR_OPTIONS, themeColorTokens, themeTokens, themeCss } from "./palette";
export { hostColorTokens, auditThemeTokenCoverage } from "./coverage";
export { entryLabel, parseAppearance } from "./preferences";
export { SIDEBAR_MARKUP, markSidebarEntries, sidebarEntryCss } from "./sidebar";
export { syntaxTokens } from "./syntax";
export { GEOMETRY_CSS } from "./styles";
export { apply } from "./apply";

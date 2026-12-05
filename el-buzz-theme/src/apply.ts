// apply(ctx): registers the code block, inserts and keeps the stylesheet current, marks sidebar rows, reports the
// theme's status on <html>, registers the Settings card and the Appearance page, and undoes it all on unload.
import type { Context, Page, SettingsCard } from "@buzz/author";
import { createAppearanceControls, createAppearancePage, createSyntaxCode, createThemeIcon } from "./components";
import type { ThemeRuntime } from "./components";
import { ACCENT_PREFERENCE, APPEARANCE_ICON, APPEARANCE_PAGE_ID, APPEARANCE_PREFERENCE, MARK, MAX_SIDEBAR_ENTRIES, STATUS, STYLE_ID, UNCLASSIFIED } from "./constants";
import { auditThemeTokenCoverage, hostColorTokens } from "./coverage";
import { BUZZ_PALETTE, PAGE, themeTokens } from "./palette";
import { readAccent, readAppearance } from "./preferences";
import { markSidebarEntries, unmarkSidebarEntries } from "./sidebar";
import { themeStylesheet } from "./styles";
import { highlights } from "./syntax";
import type { Coverage, ThemeSnapshot, ThemeStatus } from "./types";

/** Defined by the build: the generated version block (VERSIONING.md). */
declare function announceVersion(): void;

export function apply(ctx: Context): void {
  announceVersion(); // first, so EL Hub sees this version even if activation fails later
  const React = ctx.react;
  const SyntaxCode = createSyntaxCode(React);
  ctx.conversation.registerCodeBlock({
    id: "syntax",
    title: "Syntax highlighting",
    matches: (language) => highlights(language),
    component: SyntaxCode,
  });
  const root = document.documentElement;
  const listeners = new Set<(snapshot: ThemeSnapshot) => void>();
  const previousMark = root.getAttribute(MARK);
  const previousStatus = root.getAttribute(STATUS);
  const previousUnclassified = root.getAttribute(UNCLASSIFIED);
  let accent = readAccent();
  let appearance = readAppearance();
  let sidebarEntries: string[] = [];
  let preferenceError = "";
  let status: ThemeStatus = "inactive";
  let diagnostics: Coverage | null = null;
  let missing: string[] = [];
  document.getElementById(STYLE_ID)?.remove();
  const hostTokens = hostColorTokens(document);

  const style = document.createElement("style");
  style.id = STYLE_ID;
  const stylesheet = () => themeStylesheet(accent, appearance);
  style.textContent = stylesheet();
  document.head.appendChild(style);
  root.setAttribute(MARK, "");

  function snapshot(): ThemeSnapshot {
    return { accent, appearance, sidebarEntries, preferenceError, status, diagnostics, missing };
  }
  function emit(): void {
    const current = snapshot();
    for (const listener of listeners) listener(current);
  }
  function audit(): void {
    const dark = root.getAttribute("data-color-mode") === "dark";
    if (accent === BUZZ_PALETTE) {
      // No palette is applied, so there is no coverage to claim or check.
      status = "stock";
      diagnostics = null;
      missing = [];
    } else if (!dark) {
      status = "inactive";
    } else {
      const computed = globalThis.getComputedStyle?.(root);
      const neutral = computed?.getPropertyValue("--neutral-3").trim();
      const computedAccent = computed?.getPropertyValue("--accent-9").trim().toLowerCase();
      missing = Object.keys(themeTokens(accent, appearance.colors)).filter((name) => !computed?.getPropertyValue(name).trim());
      diagnostics = auditThemeTokenCoverage(hostTokens, accent);
      status =
        neutral === PAGE && (!accent || computedAccent === accent) && missing.length === 0
          ? "active"
          : "check";
    }
    root.setAttribute(STATUS, status);
    root.setAttribute(UNCLASSIFIED, String(diagnostics?.unclassified.length ?? 0));
  }
  // Sidebar rows remount as Buzz navigates; re-mark them after DOM changes,
  // coalesced to one scan per task. Only attributes are written, and attribute
  // changes are not observed, so marking cannot trigger itself.
  let markPending = false;
  let disposed = false;
  function markSidebar(): void {
    markPending = false;
    if (disposed) return;
    let found: string[] = [];
    try { found = markSidebarEntries(document, appearance.entries); } catch { found = []; }
    // Remember entries seen this session so Settings lists them even when the
    // sidebar is collapsed; bounded like saved overrides.
    const known = [...new Set([...sidebarEntries, ...found])].slice(0, MAX_SIDEBAR_ENTRIES);
    if (known.length !== sidebarEntries.length) {
      sidebarEntries = known;
      emit();
    }
  }
  function scheduleMark(): void {
    if (markPending) return;
    markPending = true;
    setTimeout(markSidebar, 0);
  }
  const sidebarObserver = new MutationObserver(scheduleMark);
  if (document.body) sidebarObserver.observe(document.body, { childList: true, subtree: true, characterData: true });
  function update(): void {
    style.textContent = stylesheet();
    audit();
    markSidebar();
    emit();
  }
  const observer = new MutationObserver(update);
  observer.observe(root, {
    attributes: true,
    attributeFilter: ["data-color-mode", "data-accent"],
  });
  update();
  ctx.effect(() => () => {
    observer.disconnect();
    disposed = true;
    sidebarObserver.disconnect();
    unmarkSidebarEntries(document);
    style.remove();
    if (previousMark === null) root.removeAttribute(MARK);
    else root.setAttribute(MARK, previousMark);
    if (previousStatus === null) root.removeAttribute(STATUS);
    else root.setAttribute(STATUS, previousStatus);
    if (previousUnclassified === null) root.removeAttribute(UNCLASSIFIED);
    else root.setAttribute(UNCLASSIFIED, previousUnclassified);
    listeners.clear();
  });

  const runtime: ThemeRuntime = {
    ctx,
    SyntaxCode,
    snapshot,
    appearance: () => appearance,
    listen: (listener) => { listeners.add(listener); },
    unlisten: (listener) => { listeners.delete(listener); },
    chooseAccent(next) {
      accent = next;
      preferenceError = "";
      try {
        localStorage.setItem(ACCENT_PREFERENCE, next);
      } catch {
        preferenceError = "The choice applies now but could not be saved for the next launch.";
      }
      update();
    },
    saveAppearance(next) {
      appearance = next;
      preferenceError = "";
      try {
        localStorage.setItem(APPEARANCE_PREFERENCE, JSON.stringify(next));
      } catch {
        preferenceError = "The choice applies now but could not be saved for the next launch.";
      }
      update();
    },
    reportProblem(message) {
      preferenceError = message;
      emit();
    },
  };
  const AppearanceControls = createAppearanceControls(React, runtime);
  const ThemeIcon = createThemeIcon(React);

  // The card id stays: EL Hub Readiness "Open theme settings" link targets it.
  ctx.settingsCards.register({
    id: "el-buzz-theme",
    title: "Enrich Layer theme",
    // Boundary: the SDK types a card icon as Buzz's own branded DefinedIcon (a unique symbol only Buzz's icon
    // factory mints); Buzz renders the icon as a component, and this card has always passed this one.
    icon: ThemeIcon as unknown as SettingsCard["icon"],
    group: "Plugins",
    component: AppearanceControls,
  });

  const AppearancePage = createAppearancePage(React, AppearanceControls);
  const page: Page = { id: APPEARANCE_PAGE_ID, title: "Enrich Layer theme", primary: true, component: AppearancePage };
  // Fall back for a host that rejects the icon field, as hub/ does for its fields.
  const attempts: Page[] = [{ ...page, icon: APPEARANCE_ICON }, page];
  for (let i = 0; i < attempts.length; i++) {
    try { ctx.pages.register(attempts[i]); break; } catch (error) { if (i === attempts.length - 1) throw error; }
  }
}

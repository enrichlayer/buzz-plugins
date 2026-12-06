// {{name}} for Buzz: one page, drawn the way Buzz draws its own (AGENTS.md, Design: look native to Buzz).
// Buzz supplies React and the plugin API at runtime: @buzz/author is imported for types only, React is ctx.react
// (classic JSX), and the build (npm run build) bundles src/ into plugin.js with no runtime imports.
import type { Context } from "@buzz/author";
import type { ComponentType, ReactNode } from "react";

/** Defined by plugin.js's generated version block (VERSIONING.md), which the build puts above this code. */
declare function announceVersion(): void;

export const inject = ["react", "pages"];

/** The Buzz ui controls this page uses when the host has them (ctx.reflect.get("ui")); plain elements otherwise. */
interface HostButtonProps { variant?: string; size?: string; onClick?: () => void; children?: ReactNode }
interface HostUi { Button: ComponentType<HostButtonProps> }

function hostUi(ctx: Context): HostUi | null {
  try {
    // ui is optional (guide: "read them with ctx.reflect.get"); its controls are untyped in @buzz/author, so read it as
    // unknown and check what this page needs.
    const ui: unknown = ctx.reflect?.get?.("ui");
    return typeof (ui as Partial<HostUi> | null)?.Button === "function" ? (ui as HostUi) : null;
  } catch { return null; }
}

export function apply(ctx: Context) {
  announceVersion();
  const React = ctx.react;
  const ui = hostUi(ctx);

  function Page() {
    const [count, setCount] = React.useState(0);
    const label = `Clicked ${count} ${count === 1 ? "time" : "times"}`;
    return (
      <section style={{ padding: "var(--space-8, 32px)", display: "grid", gap: "var(--space-4, 16px)", color: "var(--text-standard, #1f2328)", fontSize: "var(--text-body-sm, 14px)", lineHeight: "var(--text-body-sm--line-height, 20px)" }}>
        <h1 style={{ margin: 0 }}>{"{{name}}"}</h1>
        <p style={{ margin: 0, color: "var(--text-subtle, #59636e)" }}>Edit src/index.tsx, then npm run sync.</p>
        <div>
          {ui
            ? <ui.Button variant="subtle" size="sm" onClick={() => setCount(count + 1)}>{label}</ui.Button>
            : <button type="button" onClick={() => setCount(count + 1)}>{label}</button>}
        </div>
      </section>
    );
  }

  ctx.pages.register({ id: "main", title: "{{name}}", primary: true, component: Page });
}

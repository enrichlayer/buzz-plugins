// Answer ratings for Buzz: "Was this answer helpful?" under an agent's answer, sent to the community's own service.
// Buzz supplies React and the plugin API at runtime: @buzz/author is imported for types only, React is ctx.react
// (classic JSX), and the build (npm run build) bundles src/ into plugin.js with no runtime imports.
import type { Context } from "@buzz/author";
import { createCard } from "./card";
import { createHelper } from "./helper";
import { createRatings } from "./ratings";
import type { PluginUi } from "./standard/host";
import { fieldOf } from "./standard/json";
import { CSS } from "./styles";

/** Defined by plugin.js's generated version block (VERSIONING.md), which the build puts above this code. */
declare function announceVersion(): void;

export { answerMarker } from "./marker";
export const inject = ["react", "conversation", "relay", "host"];

/** Buzz's own button and text field, or null on a Buzz without them (plain elements are drawn instead). */
function hostUi(ctx: Context): Pick<PluginUi, "Button" | "Input"> | null {
  try {
    const ui: unknown = ctx.reflect.get("ui");
    return fieldOf(ui, "Button") && fieldOf(ui, "Input") ? (ui as PluginUi) : null;
  } catch { return null; }
}

export function apply(ctx: Context) {
  announceVersion();
  const sheet = document.createElement("style");
  sheet.textContent = CSS;
  document.head.append(sheet);
  ctx.effect(() => () => sheet.remove());
  const helper = createHelper((id, input) => ctx.host.runCommand(id, input));
  ctx.conversation.registerAccessory({
    id: "answer-rating",
    title: "Answer ratings",
    placement: "message",
    component: createCard(ctx, { ui: hostUi(ctx), helper, ratings: createRatings() }),
  });
}

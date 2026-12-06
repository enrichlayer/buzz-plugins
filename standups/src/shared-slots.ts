// The window slots Standups shares with Enrich Layer's Linear plugin (both run in Buzz's one window): Linear's issue
// preview renderer, which Standups draws Linear links with, and Standups' claim on a message, which Linear then leaves
// alone. Symbol.for keys, so each plugin finds the other's slot without importing it. Only the React renderer and the
// ownership predicate are shared, never a credential.
import type { ComponentType } from "react";
import type { IssuePreviewProps, SectionSource } from "./types";

/** Linear's IssuePreview component. */
export const PREVIEW_KEY: unique symbol = Symbol.for("enrichlayer.linear.preview.v1");
/** Whether Standups shows a message itself (Linear then adds no previews to it). */
export const CLAIMS_KEY: unique symbol = Symbol.for("enrichlayer.standups.claims.v1");
/** The window event either plugin dispatches when it fills or empties its slot. */
export const INTEGRATION_CHANGED = "enrichlayer.standups.integration.v1";

declare global {
  interface Window {
    [PREVIEW_KEY]?: ComponentType<IssuePreviewProps>;
    [CLAIMS_KEY]?: (message: SectionSource) => boolean;
  }
}

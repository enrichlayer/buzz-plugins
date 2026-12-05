// The window slots Linear shares with Enrich Layer's Standups plugin (both run in Buzz's one window): Linear's issue
// preview renderer, which Standups draws Linear links with, and Standups' claim on a message, which Linear then
// leaves alone. Symbol.for keys, so each plugin finds the other's slot without importing it.
import type { ComponentType } from "react";
import type { HostMessage } from "./host-ui";

/** Linear's IssuePreview component, for Standups. */
export const PREVIEW_KEY: unique symbol = Symbol.for("enrichlayer.linear.preview.v1");
/** Whether Standups shows a message itself (Linear then adds no previews to it). */
export const CLAIMS_KEY: unique symbol = Symbol.for("enrichlayer.standups.claims.v1");

/** An issue preview's props: the issue, the workspaces its references name (null: any), and how to open it. */
export interface IssuePreviewProps {
  id: string;
  workspaces: (string | null)[];
  open?: ((url: string) => unknown) | undefined;
}

declare global {
  interface Window {
    [PREVIEW_KEY]?: ComponentType<IssuePreviewProps>;
    [CLAIMS_KEY]?: (message: HostMessage) => unknown;
  }
}

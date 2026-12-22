// What the tests hand el-unfurl in place of Buzz, typed by what they read: the registrations they capture and the
// replies their fake host gives. Buzz's own SDK types meet these only at host().
import assert from "node:assert/strict";
import type { Context } from "@buzz/author";
import type { ComponentType } from "react";

// The fakes hand apply only the services the plugin reads; Buzz's Context type is the whole host.
export const host = (services: object): Context => services as Context;

// A fake storage holds only the methods its test exercises (one that throws on read needs no setItem).
export const storage = (fake: object): Storage => fake as Storage;

/** value, failing the test when it is missing (where the test expects it present). */
export function present<T>(value: T | null | undefined): T {
  assert.ok(value !== null && value !== undefined, "expected a value");
  return value;
}

/** What a card or link component is given (Buzz's LinkPreviewProps, and the link renderer's). */
export type CardProps = {
  key?: string | number;
  url: string;
  open?: () => boolean;
  messageId?: string;
  dismiss?: () => Promise<void>;
  written?: string;
  interactive?: boolean;
};

/** A registered link preview or link renderer, as the tests capture it. */
export type Renderer = {
  drafts?: true;
  id: string;
  title: string;
  key?: string;
  order?: number | ((url: string) => number);
  className?: string;
  matches(url: string): boolean;
  component: ComponentType<CardProps>;
};

/** A page as host.readPage answers. */
export type PageReply = {
  status: number;
  location?: string;
  preview?: { title?: string; description?: string; siteName?: string; image?: string; imageAlt?: string; icon?: string };
};

/** Image bytes as host.requestBytes answers. */
export type BytesReply = { status: number; headers: Record<string, string>; body: Uint8Array };

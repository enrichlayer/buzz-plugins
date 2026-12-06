// Reading signed events: their tags, labels and order.
import { REVIEW_PROTOCOL } from "./constants";
import { list } from "./standard/json";
import type { SignedEvent } from "./types";
import type { Tagged } from "./visual-review/protocol";

export const tags = (event: Tagged, name: string): (readonly string[])[] =>
  list(event?.tags).filter((tag) => tag[0] === name);
export const tag = (event: Tagged, name: string): string | null => tags(event, name)[0]?.[1] ?? null;
export const roles = (event: Tagged) => tags(event, "t").map((value) => value[1]);
export const byTime = (a: SignedEvent, b: SignedEvent) => a.created_at - b.created_at || a.id.localeCompare(b.id);
export const isStockReview = (event: SignedEvent | null | undefined) => event?.kind === 9 && roles(event).includes(REVIEW_PROTOCOL);
export const referencesReview = (event: SignedEvent, id: string) => tags(event, "e").some((value) =>
  value[1] === id && value[3] === (event.kind === 1 ? "root" : "review")
);

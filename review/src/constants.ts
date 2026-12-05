export const HEX64 = /^[0-9a-f]{64}$/i;
export const COMMIT = /^[0-9a-f]{40,64}$/i;
export const ROLES = [
  "review-request",
  "approval",
  "changes-requested",
  "review-thread-resolve",
  "review-thread-reopen",
];
export const REVIEW_PROTOCOL = "enrichlayer.review.v2";
export const CHECKOUT_STORAGE = "enrichlayer.review.checkouts.v1";
export const VIEWED_STORAGE = "enrichlayer.review.viewed.v1";
export const MAX_DIFF = 16 * 1024 * 1024;
export const REVIEW_THREAD = "review-thread";
export const THREAD_PANEL = "enrichlayer.review:thread/";
export const REVIEW_PANEL_ROUTE = /^enrichlayer\.review:thread\/([0-9a-f]{64})(\/visual)?$/;

/** HEX64.test(value ?? ""), as a type guard. */
export const isHex64 = (value: string | null | undefined): value is string => HEX64.test(value ?? "");
/** COMMIT.test(value ?? ""), as a type guard. */
export const isCommit = (value: string | null | undefined): value is string => COMMIT.test(value ?? "");

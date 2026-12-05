const HEX64 = /^[0-9a-f]{64}$/i;
const COMMIT = /^[0-9a-f]{40,64}$/i;
const ROLES = [
  "review-request",
  "approval",
  "changes-requested",
  "review-thread-resolve",
  "review-thread-reopen",
];
export const REVIEW_PROTOCOL = "enrichlayer.review.v2";
const CHECKOUT_STORAGE = "enrichlayer.review.checkouts.v1";
const VIEWED_STORAGE = "enrichlayer.review.viewed.v1";
const MAX_DIFF = 16 * 1024 * 1024;

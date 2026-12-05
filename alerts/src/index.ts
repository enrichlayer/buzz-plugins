// Grafana Alerts for Buzz: incidents in a verified private #alerts channel, claimed with a thread reply.
//
// The publisher posts each incident as a six-line message (parse) and edits or replies as it changes; the page lists
// the newest version of each thread (queue). Nothing is shown or sent until Web Crypto confirms that the community
// origin, the channel and the publisher hash to the pinned BINDING (access.ts), and the viewer is a member of that
// private channel.

export { parse, queue } from "./incident";
export { apply } from "./apply";

export const inject = ["react", "conversation", "relay", "pages", "navigation"];

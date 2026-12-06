// Standups for Buzz: daily check-ins and check-outs in a channel the team chooses (#team-daily by default), drawn as a
// card, with the team's status on the Standups page. It shares nothing at run time with another plugin: Linear issue
// links in a standup are listed by their keys, read with Standups' own copy of the link rules.

export { apply } from "./apply";
export { issueIdFromUrl, linearIssueReferenceFromUrl, linearMessageReferences } from "./standard/linear-links";

export const inject = ["react","conversation","pages","relay","navigation","host","panels"];

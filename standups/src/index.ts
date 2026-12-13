// Standups for Buzz: daily check-ins and check-outs in a channel the team chooses (#team-daily by default), drawn as a
// card, with the team's status on the Standups page. Linear issue previews come from Enrich Layer's Linear plugin when
// it is installed (src/standard/shared-slots.ts).

export { apply } from "./apply";
export { issueIdFromUrl, linearIssueReferenceFromUrl, linearMessageReferences } from "./standard/linear-links";

export const inject = ["react","conversation","pages","relay","navigation","host","panels","settingsCards"];

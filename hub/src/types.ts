import type { GitSourceAnswer } from "./host-types";
// EL Hub's own types: the catalog, installer answers, team status reports and the shapes passed between modules.

/** The fields of an object that came from outside (JSON, localStorage, a relay event, the host), each still unknown. */
export type Fields = Readonly<Record<string, unknown>>;

/** A git install source, in the grammar Buzz's installer accepts (parseInstallSource). */
export interface InstallSource {
  repository: string;
  reference: string;
  path?: string;
  commit?: string;
}

/** An entry of EL Hub's own catalog (CATALOG): every team plugin installs from this repository. */
export interface CatalogEntry {
  id: string;
  name: string;
  description: string;
  required: boolean;
  source: InstallSource;
}

/** A catalog entry that passed validateCatalog. required is false only for optional plugins. */
export interface ValidRow {
  ok: true;
  id: string;
  name: string;
  description: string;
  required: boolean;
  source?: InstallSource;
}

/** A catalog entry validateCatalog refused: shown with its error, never installed. */
export interface InvalidRow {
  ok: false;
  label: string;
  error: string;
}

export type CatalogRow = ValidRow | InvalidRow;

/** A plugin we no longer ship (RETIRED). */
export interface RetiredPlugin {
  id: string;
  name: string;
  reason: string;
}

/** An install state as a team status report words it (reportState). */
export type ReportState = "installed" | "not-installed" | "unknown";

/** Where an installed plugin follows updates from (classifyInstallSource). */
export type InstallOrigin = "main" | "pinned" | "unknown";

/** readSourceInfo: the saved source kind, and the saved git source when the host gives it. */
export interface SourceInfo {
  kind?: string;
  details?: GitSourceAnswer;
}

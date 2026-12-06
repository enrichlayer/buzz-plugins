// The usage topic's accounts, whitelisted for display: the legacy projection and the canonical capacity contract.
import type { CapacityContract, LedgerPeriod, LegacyUsage } from "./types";
import { list } from "./standard/json";
import { number, text } from "./values";

export const ACCOUNT_STATES = new Set([
  "available", "auth-required", "auth-expired", "stale", "credits-exhausted",
  "rate-limited", "unreachable", "unsupported",
]);
/** A ledger period's calls and tokens, each a finite number or null. */
const ledgerPeriod = (period: LedgerPeriod | null | undefined) => ({ calls: number(period?.calls), ctx: number(period?.ctx), output: number(period?.output) });
/** Whitelist the credential-free account projection; never render raw rows. */
export function usageAccounts(snapshot: LegacyUsage | null | undefined) {
  return list(snapshot?.accounts).flatMap((account) => {
    if (!account || typeof account.id !== "string" || typeof account.provider !== "string" ||
      !ACCOUNT_STATES.has(account.state)) return [];
    return [{
      id: account.id.slice(0, 200),
      provider: account.provider.slice(0, 40),
      label: text(account.label, 200) ?? account.id.slice(0, 200),
      plan: text(account.plan, 200),
      state: account.state,
      source: text(account.source, 40),
      detail: text(account.detail, 1000),
      registrySource: text(account.registrySource, 40),
      windows: list(account.windows).flatMap((window) => {
        if (!window || typeof window.id !== "string") return [];
        return [{
          id: window.id.slice(0, 100), label: text(window.label, 200) ?? window.id.slice(0, 100),
          usedPercent: number(window.usedPercent), resetsAt: text(window.resetsAt, 100),
        }];
      }),
      creditBalances: list(account.creditBalances).flatMap((balance) => {
        if (!balance || typeof balance.currency !== "string" || typeof balance.total !== "string") return [];
        return [{
          currency: balance.currency.slice(0, 20), total: balance.total.slice(0, 100),
          granted: text(balance.granted, 100), purchased: text(balance.purchased, 100),
        }];
      }),
      resetCredits: account.resetCredits && number(account.resetCredits.available) !== null ? {
        available: account.resetCredits.available,
        history: list(account.resetCredits.history).slice(0, 10).map((event) => ({
          id: text(event?.id, 100) ?? "reset", usedAt: text(event?.usedAt, 100), summary: text(event?.summary, 500) ?? "",
        })),
      } : null,
      ledger: account.ledger ? {
        today: ledgerPeriod(account.ledger.today),
        d7: ledgerPeriod(account.ledger.d7),
        lastAt: text(account.ledger.lastAt, 100),
        exhausted: account.ledger.exhausted ? { at: text(account.ledger.exhausted.at, 100), trigger: text(account.ledger.exhausted.trigger, 200) } : null,
      } : null,
    }];
  });
}

// Credit amounts are canonical display strings; never reinterpret or round them.
const creditAmount = (value: unknown): string | null => typeof value === "string" && value.length > 0 && value.length <= 128 ? value : null;

/** A window of a capacity account, as capacityProjection whitelists it: usedPercent is null without a valid reading. */
export type CapacityWindow = { id: string; label: string; resetsAt: string | null; model: string | null; scope: string | null }
  & ({ usedPercent: number } | { usedPercent: null });

/** Display only the canonical, credential-free capacity contract. */
export function capacityProjection(value: CapacityContract | null | undefined) {
  if (!value || value.schemaVersion !== 1 || !Array.isArray(value.accounts) || !Array.isArray(value.resetEvents)) return null;
  const accounts = value.accounts.flatMap((row) => !row || typeof row.id !== "string" || typeof row.provider !== "string" ? [] : [{
    id: text(row.id, 200), label: text(row.displayLabel, 200) || row.id.slice(0, 200), email: text(row.email, 250),
    provider: text(row.provider, 40), plan: text(row.planType, 200), status: text(row.status, 80) || "no-reading",
    stale: row.stale === true, lastSuccessAt: text(row.lastSuccessAt, 100), lastAttemptAt: text(row.lastAttemptAt, 100),
    creditBalances: list(row.creditBalances).flatMap((balance) => !balance || typeof balance.currency !== "string" ? [] : [{
      currency: text(balance.currency, 20), total: creditAmount(balance.total),
      granted: creditAmount(balance.granted), purchased: creditAmount(balance.purchased),
    }]),
    resetCredits: row.resetCredits && typeof row.resetCredits === "object" ? {
      available: Number.isSafeInteger(row.resetCredits.available) && row.resetCredits.available >= 0 ? row.resetCredits.available : null,
      history: list(row.resetCredits.history).slice(0, 10).flatMap((event) => !event || typeof event.id !== "string" ? [] : [{
        id: text(event.id, 100), summary: text(event.summary, 500) || "Reset credit event", usedAt: text(event.usedAt, 100),
      }]),
    } : null,
    windows: list(row.windows).flatMap<CapacityWindow>((entry) => !entry || typeof entry.id !== "string" ? [] : [{
      id: text(entry.id, 100), label: text(entry.label, 200) || entry.id.slice(0, 100),
      usedPercent: number(entry.usedPercent) !== null && entry.usedPercent >= 0 && entry.usedPercent <= 100 ? entry.usedPercent : null,
      resetsAt: text(entry.resetsAt, 100), model: text(entry.model, 100), scope: text(entry.scope, 40),
    }]),
  }]);
  const ids = new Set(accounts.map((row) => row.id));
  return {
    generatedAt: text(value.generatedAt, 100), rolloutPending: value.rolloutPending === true, canRegister: value.canRegister === true,
    accounts,
    averages: list(value.averages).flatMap((row) => !row || typeof row.id !== "string" ||
      ![row.provider, row.planType, row.label].every((item) => typeof item === "string" && item.length > 0) ||
      !Number.isSafeInteger(row.sampleSize) || row.sampleSize < 2 ||
      number(row.remainingPercent) === null || row.remainingPercent < 0 || row.remainingPercent > 100 ||
      typeof row.validUntil !== "string" || !Number.isFinite(Date.parse(row.validUntil)) ? [] : [{
        id: text(row.id, 500), provider: text(row.provider, 40), plan: text(row.planType, 200),
        label: text(row.label, 200), sampleSize: row.sampleSize,
        remainingPercent: row.remainingPercent, validUntil: row.validUntil,
      }]),
    resetEvents: value.resetEvents.flatMap((event) => !event || typeof event.id !== "string" || !ids.has(event.accountId) || typeof event.resetsAt !== "string" || !Number.isFinite(Date.parse(event.resetsAt)) ? [] : [{
      id: text(event.id, 500), accountId: event.accountId, label: text(event.label, 200) || "Reset",
      resetsAt: event.resetsAt, period: text(event.period, 40), model: text(event.model, 100), scope: text(event.scope, 40),
      stale: event.stale === true,
    }]).sort((a, b) => a.resetsAt.localeCompare(b.resetsAt) || a.id.localeCompare(b.id)),
  };
}
/** An account of the legacy usage projection, as usageAccounts whitelists it. */
export type UsageAccount = ReturnType<typeof usageAccounts>[number];
/** The capacity contract as capacityProjection whitelists it. */
export type CapacityProjection = NonNullable<ReturnType<typeof capacityProjection>>;
/** An account of the capacity contract, as capacityProjection whitelists it. */
export type CapacityAccount = CapacityProjection["accounts"][number];

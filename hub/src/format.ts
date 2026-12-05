/** "just now", "12 min ago", "5 h ago", "3 days ago". */
export function ageText(at: number, now: number) {
  const ms = now - at;
  if (!Number.isFinite(ms) || ms < 60000) return "just now";
  if (ms < 3600000) return `${Math.floor(ms / 60000)} min ago`;
  if (ms < 86400000) return `${Math.floor(ms / 3600000)} h ago`;
  const days = Math.floor(ms / 86400000);
  return days === 1 ? "1 day ago" : `${days} days ago`;
}

// ---- Diagnostics (read only) ----

export const yn = (v: unknown) => (v ? "yes" : "no");

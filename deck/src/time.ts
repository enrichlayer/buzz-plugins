// Times as the Operator page writes them: relative ages, reset countdowns and calendar days.

/** Date.parse of a time that may be missing: Date.parse reads its argument as a string, so a missing time (null or
 * undefined) parses as "null" or "undefined" do, to NaN. */
export const parseTime = (value: string | null | undefined): number => Date.parse(String(value));

/** "5m ago", "3d ago" for a time (epoch ms or a date string), "just now" for the last minute, "Unknown" without one. */
export function relativeTime(value: string | number | null | undefined, now = Date.now()): string {
  const ms = value == null || value === "" ? NaN : typeof value === "number" ? value : Date.parse(value);
  if (!Number.isFinite(ms)) return "Unknown";
  const seconds = Math.max(0, Math.floor((now - ms) / 1000));
  return seconds < 60 ? "just now" : seconds < 3600 ? `${Math.floor(seconds / 60)}m ago` : seconds < 86400 ? `${Math.floor(seconds / 3600)}h ago` : `${Math.floor(seconds / 86400)}d ago`;
}
export const dayKey = (date: Date): string => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
export const shiftDay = (date: Date, amount: number): Date => new Date(date.getFullYear(), date.getMonth(), date.getDate() + amount, 12);
/** The 42 days of the month grid around `selected` (from Monday) and the 7 days of its week, each at local noon. */
export function calendarDays(selected: Date): { month: Date[]; week: Date[] } {
  const month = new Date(selected.getFullYear(), selected.getMonth(), 1, 12);
  const start = shiftDay(month, -((month.getDay() + 6) % 7));
  const week = shiftDay(selected, -((selected.getDay() + 6) % 7));
  return { month: Array.from({ length: 42 }, (_, index) => shiftDay(start, index)), week: Array.from({ length: 7 }, (_, index) => shiftDay(week, index)) };
}
/** "Resets in 2d 1h" until a reset time. */
export function resetCountdown(value: string | null | undefined, now = Date.now()): string {
  const at = parseTime(value);
  if (!Number.isFinite(at)) return "Reset time unknown";
  const minutes = Math.ceil((at - now) / 60000);
  if (minutes <= 0) return "Reset time passed · awaiting reading";
  return minutes < 60 ? `Resets in ${minutes}m` : minutes < 1440 ? `Resets in ${Math.floor(minutes / 60)}h ${minutes % 60}m` : `Resets in ${Math.floor(minutes / 1440)}d ${Math.floor(minutes % 1440 / 60)}h`;
}


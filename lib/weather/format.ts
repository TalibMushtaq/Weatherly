/**
 * lib/weather/format.ts
 *
 * Shared client-side date/time formatting for weather payloads.
 */

export type TimeFormat = "12h" | "24h";

export function formatTime(
  utcStr: string,
  timezone: string,
  timeFormat: TimeFormat = "12h"
): string {
  // Providers may not supply astro data for a given day (OpenWeather's free
  // tier); an em dash reads better than a blank cell.
  if (!utcStr) return "—";

  try {
    return new Intl.DateTimeFormat("en-US", {
      hour: "numeric",
      minute: "2-digit",
      ...(timeFormat === "24h" ? { hourCycle: "h23" } : { hour12: true }),
      timeZone: timezone,
    }).format(new Date(utcStr));
  } catch {
    return "—";
  }
}

// Daily forecast dates are calendar dates, not instants. Formatting them with
// the location timezone shifts the weekday in negative-offset zones, so parse
// the components and format at noon UTC.
function parseCalendarDate(dateStr: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(dateStr);
  if (!match) return null;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(Date.UTC(year, month - 1, day, 12));
  return Number.isNaN(date.getTime()) ? null : date;
}

export function formatCalendarDate(dateStr: string): string {
  const date = parseCalendarDate(dateStr);
  if (!date) return dateStr;

  return new Intl.DateTimeFormat("en-US", {
    weekday: "long",
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  }).format(date);
}

export function formatDayLabel(dateStr: string, timezone: string): string {
  const normalized = dateStr.slice(0, 10);

  try {
    const today = new Date();
    const todayStr = today.toLocaleDateString("en-CA", { timeZone: timezone });
    if (todayStr === normalized) return "Today";

    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);
    if (tomorrow.toLocaleDateString("en-CA", { timeZone: timezone }) === normalized) {
      return "Tomorrow";
    }
  } catch {
    // Fall through to the weekday label if the timezone is invalid.
  }

  const date = parseCalendarDate(normalized);
  if (!date) return normalized;

  const parts = new Intl.DateTimeFormat("en-US", {
    weekday: "short",
    day: "numeric",
    timeZone: "UTC",
  }).formatToParts(date);
  const weekday = parts.find((part) => part.type === "weekday")?.value ?? "";
  const day = parts.find((part) => part.type === "day")?.value ?? "";
  return `${weekday} ${day}`.trim();
}

export function formatRelativeTime(isoStr: string): string {
  if (!isoStr) return "—";

  const diffMs = Date.now() - new Date(isoStr).getTime();
  if (!Number.isFinite(diffMs)) return "—";

  const seconds = Math.max(0, Math.floor(diffMs / 1000));
  if (seconds < 60) return `${seconds}s ago`;
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  return `${Math.floor(minutes / 60)}h ago`;
}

export function localHour(timezone: string, now = new Date()): number {
  try {
    return Number(
      new Intl.DateTimeFormat("en-US", {
        hour: "numeric",
        hour12: false,
        timeZone: timezone,
      }).format(now)
    );
  } catch {
    return now.getHours();
  }
}

/**
 * Night detection prefers the day's real sunrise/sunset instants and falls back
 * to the location's local hour when astro data is missing.
 */
export function isNightNow(
  day: { sunrise: string; sunset: string },
  timezone: string,
  now = new Date()
): boolean {
  const sunrise = new Date(day.sunrise).getTime();
  const sunset = new Date(day.sunset).getTime();

  if (Number.isFinite(sunrise) && Number.isFinite(sunset) && sunset > sunrise) {
    const timestamp = now.getTime();
    return timestamp < sunrise || timestamp > sunset;
  }

  const hour = localHour(timezone, now);
  return hour < 6 || hour >= 18;
}

export function formatDayLength(sunrise: string, sunset: string): string {
  const start = new Date(sunrise).getTime();
  const end = new Date(sunset).getTime();
  if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) return "—";

  const minutes = Math.round((end - start) / 60_000);
  return `${Math.floor(minutes / 60)}h ${minutes % 60}m`;
}

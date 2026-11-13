import { describe, it, expect } from "vitest";
import {
  formatCalendarDate,
  formatDayLabel,
  formatRelativeTime,
  formatTime,
} from "@/lib/weather/format";

describe("formatCalendarDate", () => {
  it("formats a date-only value without shifting in negative-offset zones", () => {
    // Regression: new Date("2026-11-13") is UTC midnight, which rendered as
    // Nov 12 in America/New_York.
    const formatted = formatCalendarDate("2026-11-13");
    expect(formatted).toContain("Nov");
    expect(formatted).toContain("13");
    expect(formatted).not.toContain("12");
  });

  it("returns the input when the date is malformed", () => {
    expect(formatCalendarDate("not-a-date")).toBe("not-a-date");
  });
});

describe("formatDayLabel", () => {
  it("labels the current UTC date as Today", () => {
    const today = new Date().toISOString().slice(0, 10);
    expect(formatDayLabel(today, "UTC")).toBe("Today");
  });

  it("uses the date's weekday for other dates", () => {
    expect(formatDayLabel("2026-11-20", "UTC")).toBe("Fri 20");
  });
});

describe("formatTime", () => {
  const sunset = "2026-11-13T21:14:00.000Z";

  it("renders the location-local 12-hour time", () => {
    expect(formatTime(sunset, "Asia/Tokyo", "12h")).toBe("6:14 AM");
  });

  it("renders the location-local 24-hour time", () => {
    expect(formatTime(sunset, "Asia/Tokyo", "24h")).toMatch(/06:14/);
  });

  it("returns an em dash for missing astro data", () => {
    expect(formatTime("", "Asia/Tokyo")).toBe("—");
  });
});

describe("formatRelativeTime", () => {
  it("formats recent timestamps", () => {
    expect(formatRelativeTime(new Date(Date.now() - 5_000).toISOString())).toMatch(/s ago/);
    expect(formatRelativeTime(new Date(Date.now() - 5 * 60_000).toISOString())).toBe("5m ago");
  });
});

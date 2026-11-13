"use client";

/**
 * SunArc — a small daylight visualization derived from the day's real astro
 * instants. It adds a memorable focal point without requiring hourly data.
 */

import React from "react";
import type { NormalizedWeather } from "@/lib/weather/types";
import type { TimeFormat } from "@/lib/weather/format";
import { formatDayLength, formatTime } from "@/lib/weather/format";

type DailyItem = NormalizedWeather["daily"][number];

export interface SunArcProps {
  day: DailyItem;
  timezone: string;
  timeFormat: TimeFormat;
  isNight: boolean;
  nowMs: number;
}

export function SunArc({ day, timezone, timeFormat, isNight, nowMs }: SunArcProps) {
  const sunrise = new Date(day.sunrise).getTime();
  const sunset = new Date(day.sunset).getTime();
  const hasAstro = Number.isFinite(sunrise) && Number.isFinite(sunset) && sunset > sunrise;

  const progress = !isNight && hasAstro
    ? Math.min(1, Math.max(0, (nowMs - sunrise) / (sunset - sunrise)))
    : 0;
  const angle = Math.PI * progress;
  const cx = 170 - 130 * Math.cos(angle);
  const cy = 130 - 130 * Math.sin(angle);

  return (
    <section className="sun-card" aria-label="Sunrise and sunset">
      <div className="sun-head">
        <h2>Sun</h2>
        <span>{hasAstro ? formatDayLength(day.sunrise, day.sunset) : "—"} daylight</span>
      </div>

      <svg className="sun-arc" viewBox="0 0 340 170" role="img" aria-label="Daylight arc">
        <path d="M 40 130 A 130 130 0 0 1 300 130" className="sun-track" />
        <path
          d="M 40 130 A 130 130 0 0 1 300 130"
          className="sun-track-progress"
          pathLength={1}
          style={{ strokeDashoffset: 1 - progress }}
        />
        <line x1="28" y1="130" x2="312" y2="130" className="sun-horizon" />
        {hasAstro && !isNight && (
          <circle cx={cx} cy={cy} r={7} className="sun-dot" />
        )}
      </svg>

      <div className="sun-times">
        <div>
          <span className="sun-label">Sunrise</span>
          <span className="sun-value">{formatTime(day.sunrise, timezone, timeFormat)}</span>
        </div>
        <div className="sun-now">
          <span className="sun-label">{isNight ? "Below horizon" : "Daylight"}</span>
          <span className="sun-value">{isNight ? "Night" : `${Math.round(progress * 100)}%`}</span>
        </div>
        <div>
          <span className="sun-label">Sunset</span>
          <span className="sun-value">{formatTime(day.sunset, timezone, timeFormat)}</span>
        </div>
      </div>
    </section>
  );
}

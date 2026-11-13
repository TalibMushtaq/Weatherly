"use client";

/**
 * TemperatureTrend — compact SVG outlook for the 8-day forecast.
 * Keeping this dependency-free means it scales cleanly on mobile and inherits
 * theme colors without a charting library.
 */

import React, { useId } from "react";
import type { NormalizedWeather } from "@/lib/weather/types";
import type { TempUnit } from "@/lib/weather/units";
import { tempValue } from "@/lib/weather/units";
import { formatDayLabel } from "@/lib/weather/format";

type DailyItem = NormalizedWeather["daily"][number];

export interface TemperatureTrendProps {
  daily: DailyItem[];
  timezone: string;
  tempUnit: TempUnit;
}

const WIDTH = 880;
const HEIGHT = 260;
const TOP = 30;
const PLOT_HEIGHT = 150;
const PRECIP_TOP = 210;
const PRECIP_HEIGHT = 28;
const LABEL_Y = 252;
const PAD_X = 30;

export function TemperatureTrend({ daily, timezone, tempUnit }: TemperatureTrendProps) {
  const gradientId = `trend-${useId().replace(/:/g, "")}`;

  if (daily.length === 0) return null;

  const highs = daily.map((day) => day.temperatureMaxC);
  const lows = daily.map((day) => day.temperatureMinC);
  const domainMin = Math.min(...lows) - 2;
  const domainMax = Math.max(...highs) + 2;
  const domainSpan = Math.max(1, domainMax - domainMin);
  const step = daily.length > 1 ? (WIDTH - PAD_X * 2) / (daily.length - 1) : 0;
  const x = (index: number) =>
    daily.length > 1 ? PAD_X + index * step : WIDTH / 2;
  const y = (value: number) => TOP + ((domainMax - value) / domainSpan) * PLOT_HEIGHT;

  const highPoints = highs.map((value, index) => `${x(index)},${y(value)}`).join(" ");
  const lowPoints = lows.map((value, index) => `${x(index)},${y(value)}`).join(" ");
  const bandPath = [
    ...highs.map((value, index) => `${index === 0 ? "M" : "L"} ${x(index)} ${y(value)}`),
    ...[...lows]
      .map((value, index) => ({ value, index }))
      .reverse()
      .map(({ value, index }) => `L ${x(index)} ${y(value)}`),
    "Z",
  ].join(" ");

  const summary = daily
    .map(
      (day) =>
        `${formatDayLabel(day.date, timezone)}: ${tempValue(day.temperatureMinC, tempUnit)} to ${tempValue(
          day.temperatureMaxC,
          tempUnit
        )} degrees, ${day.precipitationProbability}% precipitation`
    )
    .join(". ");

  return (
    <section className="trend-card" aria-label="Temperature outlook">
      <div className="trend-head">
        <div>
          <h2>Temperature outlook</h2>
          <p>Daily high and low across the next {daily.length} days</p>
        </div>
        <div className="trend-legend">
          <span><i className="trend-key trend-key--high" /> High</span>
          <span><i className="trend-key trend-key--low" /> Low</span>
          <span><i className="trend-key trend-key--rain" /> Rain</span>
        </div>
      </div>

      <svg
        className="trend-svg"
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        role="img"
        aria-label={summary}
        preserveAspectRatio="xMidYMid meet"
      >
        <defs>
          <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--rust)" stopOpacity="0.2" />
            <stop offset="100%" stopColor="var(--rust)" stopOpacity="0" />
          </linearGradient>
        </defs>

        {[0, 0.25, 0.5, 0.75, 1].map((fraction) => (
          <line
            key={fraction}
            x1={PAD_X}
            x2={WIDTH - PAD_X}
            y1={TOP + fraction * PLOT_HEIGHT}
            y2={TOP + fraction * PLOT_HEIGHT}
            className="trend-grid-line"
          />
        ))}

        <path d={bandPath} fill={`url(#${gradientId})`} />
        <polyline points={highPoints} className="trend-line trend-line--high" pathLength={1} />
        <polyline points={lowPoints} className="trend-line trend-line--low" pathLength={1} />

        {daily.map((day, index) => (
          <g key={day.date}>
            <circle cx={x(index)} cy={y(day.temperatureMaxC)} r="4" className="trend-dot trend-dot--high">
              <title>
                {day.temperatureMaxC}° / {day.temperatureMinC}° · {day.precipitationProbability}% rain
              </title>
            </circle>
            <circle cx={x(index)} cy={y(day.temperatureMinC)} r="3" className="trend-dot trend-dot--low" />
            <rect
              x={x(index) - 9}
              y={PRECIP_TOP + PRECIP_HEIGHT - (day.precipitationProbability / 100) * PRECIP_HEIGHT}
              width="18"
              height={(day.precipitationProbability / 100) * PRECIP_HEIGHT}
              rx="4"
              className="trend-rain"
            />
            <text x={x(index)} y={LABEL_Y} className="trend-day-label">
              {formatDayLabel(day.date, timezone)}
            </text>
            <text x={x(index)} y={PRECIP_TOP - 8} className="trend-rain-label">
              {day.precipitationProbability}%
            </text>
          </g>
        ))}
      </svg>

      {/* Mobile cannot read text inside a scaled SVG; show a legible date row. */}
      <div className="trend-dates" aria-hidden="true">
        {daily.map((day) => (
          <div key={day.date}>
            <span>{formatDayLabel(day.date, timezone)}</span>
            <strong>{tempValue(day.temperatureMaxC, tempUnit)}°</strong>
          </div>
        ))}
      </div>
    </section>
  );
}

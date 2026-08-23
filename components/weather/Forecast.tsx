"use client";

/**
 * components/weather/Forecast.tsx  — Task 11.3
 *
 * 8-day forecast list. Matches the .forecast / .day-row / .row-detail structure
 * from weather-app.html. Each row expands to show wind/humidity/precip detail.
 */

import React, { useState } from "react";
import type { NormalizedWeather } from "@/lib/weather/types";
import type { TempUnit } from "@/lib/weather/units";
import { ConditionIcon, CONDITION_ICON_COLOR } from "@/lib/weather/icons";
import type { ConditionCode } from "@/lib/weather/icons";

type DailyItem = NormalizedWeather["daily"][number];

function formatDayLabel(dateStr: string, timezone: string): string {
  try {
    const d = new Date(dateStr);
    const today = new Date();
    const todayStr = today.toLocaleDateString("en-CA", { timeZone: timezone });
    const itemStr = d.toLocaleDateString("en-CA", { timeZone: timezone });
    if (todayStr === itemStr) return "Today";
    const tmw = new Date(today);
    tmw.setDate(tmw.getDate() + 1);
    const tmwStr = tmw.toLocaleDateString("en-CA", { timeZone: timezone });
    if (tmwStr === itemStr) return "Tomorrow";
    return new Intl.DateTimeFormat("en-US", {
      weekday: "short",
      day: "numeric",
      timeZone: timezone,
    }).format(d);
  } catch {
    return dateStr.slice(0, 10);
  }
}

function formatTime(utcStr: string, timezone: string): string {
  try {
    return new Intl.DateTimeFormat("en-US", {
      hour: "numeric",
      minute: "2-digit",
      hour12: true,
      timeZone: timezone,
    }).format(new Date(utcStr));
  } catch {
    return utcStr;
  }
}

interface ForecastDayProps {
  day: DailyItem;
  timezone: string;
  tempUnit: TempUnit;
  isExpanded: boolean;
  onToggle: () => void;
}

function ForecastDay({ day, timezone, tempUnit,  isExpanded, onToggle }: ForecastDayProps) {
  const code = (day.condition.code ?? "clear") as ConditionCode;
  const iconColor = CONDITION_ICON_COLOR[code] ?? "#C6432A";
  const maxTemp = tempUnit === "F"
    ? Math.round((day.temperatureMaxC * 9) / 5 + 32)
    : day.temperatureMaxC;
  const minTemp = tempUnit === "F"
    ? Math.round((day.temperatureMinC * 9) / 5 + 32)
    : day.temperatureMinC;
  const label = formatDayLabel(day.date, timezone);

  return (
    <>
      <button className="forecast-day-row" onClick={onToggle}>
        <span className="forecast-day-row__icon">
          <ConditionIcon code={code} color={iconColor} size={34} style={{ width: 34, height: 34, maxWidth: "none" }} />
        </span>
        <span className="forecast-day-row__label">
          <div className="forecast-day-row__name">{label}</div>
          <div className="forecast-day-row__condition">{day.condition.label.toLowerCase()}</div>
        </span>
        <span className="forecast-day-row__temp">{maxTemp}°</span>
        <span className="forecast-day-row__low">{minTemp}°</span>
        <svg className="forecast-day-row__chevron" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round">
          <path d={isExpanded ? "M18 15l-6-6-6 6" : "M9 6l6 6-6 6"} />
        </svg>
      </button>

      {/* Expandable detail row */}
      <div className={`forecast-day-detail${isExpanded ? " forecast-day-detail--open" : ""}`}>
        <div className="forecast-day-detail__inner">
          <div>
            <div className="forecast-day-detail__l">Sunrise</div>
            <div className="forecast-day-detail__v">{formatTime(day.sunrise, timezone)}</div>
          </div>
          <div>
            <div className="forecast-day-detail__l">Sunset</div>
            <div className="forecast-day-detail__v">{formatTime(day.sunset, timezone)}</div>
          </div>
          <div>
            <div className="forecast-day-detail__l">Precip.</div>
            <div className="forecast-day-detail__v">{day.precipitationProbability}%</div>
          </div>
        </div>
      </div>
    </>
  );
}

export interface ForecastProps {
  weather: NormalizedWeather;
  tempUnit: TempUnit;
  
}

export function Forecast({ weather, tempUnit }: ForecastProps) {
  const [expandedIdx, setExpandedIdx] = useState<number | null>(null);
  const { location, daily } = weather;

  return (
    <div className="forecast-panel">
      <div className="forecast-panel__head">
        <h2 className="forecast-panel__title">8-day outlook</h2>
        <span className="forecast-panel__location">
          {location.name}, {location.countryCode}
        </span>
      </div>
      <div className="forecast-panel__list">
        {daily.map((day, i) => (
          <ForecastDay
            key={day.date}
            day={day}
            timezone={location.timezone}
            tempUnit={tempUnit}
            isExpanded={expandedIdx === i}
            onToggle={() => setExpandedIdx(expandedIdx === i ? null : i)}
          />
        ))}
      </div>

      <style>{`
        .forecast-panel {
          background: var(--paper);
          padding: 20px 22px 6px;
          color: var(--ink);
        }
        .forecast-panel__head {
          display: flex;
          justify-content: space-between;
          align-items: baseline;
          margin-bottom: 12px;
        }
        .forecast-panel__title {
          font-family: 'Space Grotesk', sans-serif;
          font-size: 14px;
          letter-spacing: 0.04em;
          text-transform: uppercase;
        }
        .forecast-panel__location {
          font-family: 'IBM Plex Mono', monospace;
          font-size: 11px;
          color: var(--ink-soft);
        }
        .forecast-panel__list {
          display: flex;
          flex-direction: column;
        }
        .forecast-day-row {
          display: flex;
          align-items: center;
          gap: 14px;
          padding: 14px 4px;
          border-top: 1px solid var(--line-dark);
          cursor: pointer;
          background: none;
          width: 100%;
          text-align: left;
          font-family: inherit;
          color: inherit;
          border-left: none; border-right: none; border-bottom: none;
        }
        .forecast-day-row:last-of-type { border-bottom: 1px solid var(--line-dark); }
        .forecast-day-row__icon {
          width: 34px; height: 34px;
          flex-shrink: 0;
          display: flex; align-items: center; justify-content: center;
        }
        .forecast-day-row__label { flex: 1; }
        .forecast-day-row__name {
          font-family: 'Space Grotesk', sans-serif;
          font-weight: 700;
          font-size: 15px;
        }
        .forecast-day-row__condition {
          font-family: 'IBM Plex Mono', monospace;
          font-size: 11px;
          color: var(--ink-soft);
          text-transform: capitalize;
          margin-top: 2px;
        }
        .forecast-day-row__temp {
          font-family: 'Space Grotesk', sans-serif;
          font-weight: 700;
          font-size: 20px;
        }
        .forecast-day-row__low {
          font-family: 'Space Grotesk', sans-serif;
          font-weight: 400;
          font-size: 16px;
          opacity: 0.45;
          min-width: 28px;
          text-align: right;
        }
        .forecast-day-row__chevron {
          opacity: 0.35;
          flex-shrink: 0;
        }
        .forecast-day-detail {
          max-height: 0;
          overflow: hidden;
          transition: max-height 0.35s ease;
          background: var(--paper-2);
          border-radius: 10px;
        }
        .forecast-day-detail--open {
          max-height: 110px;
          margin: 0 4px 10px;
        }
        .forecast-day-detail__inner {
          display: grid;
          grid-template-columns: repeat(3, 1fr);
          gap: 10px;
          padding: 14px;
        }
        .forecast-day-detail__l {
          font-family: 'IBM Plex Mono', monospace;
          font-size: 9.5px;
          text-transform: uppercase;
          letter-spacing: 0.08em;
          color: var(--ink-soft);
          margin-bottom: 4px;
        }
        .forecast-day-detail__v {
          font-family: 'Space Grotesk', sans-serif;
          font-weight: 700;
          font-size: 13px;
        }
      `}</style>
    </div>
  );
}

"use client";

/**
 * components/weather/Conditions.tsx  — Task 11.4
 *
 * Secondary conditions detail panel. Matches the .detail-grid / .dg-item
 * structure from weather-app.html (Day Detail screen).
 */

import React from "react";
import type { NormalizedWeather } from "@/lib/weather/types";
import type { TempUnit, WindUnit } from "@/lib/weather/units";
import { formatWind, formatVisibility, uvLabel } from "@/lib/weather/units";

type CurrentWeather = NormalizedWeather["current"];

function CompassIcon({ degrees }: { degrees: number }) {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      style={{ display: "inline-block", verticalAlign: "middle", marginLeft: 4, opacity: 0.55 }}
    >
      <circle cx="12" cy="12" r="10" />
      <g transform={`rotate(${degrees}, 12, 12)`}>
        <polygon points="12,4 14,12 12,11 10,12" fill="currentColor" opacity="0.8" />
        <polygon points="12,20 14,12 12,13 10,12" fill="currentColor" opacity="0.3" />
      </g>
    </svg>
  );
}

interface ConditionCellProps {
  label: string;
  value: string;
}

function ConditionCell({ label, value }: ConditionCellProps) {
  return (
    <div className="conditions-cell">
      <div className="conditions-cell__label">{label}</div>
      <div className="conditions-cell__value">{value}</div>
    </div>
  );
}

export interface ConditionsProps {
  current: CurrentWeather;
  tempUnit: TempUnit;
  windUnit: WindUnit;
  timezone?: string;
}

export function Conditions({ current, tempUnit, windUnit }: ConditionsProps) {
  const uvSeverity = uvLabel(current.uvIndex);

  return (
    <div className="conditions-panel">
      <div className="conditions-panel__grid">
        {/* Wind */}
        <div className="conditions-cell">
          <div className="conditions-cell__label">Wind</div>
          <div className="conditions-cell__value">
            {formatWind(current.wind.speedKmh, windUnit)} {current.wind.directionLabel}
            <CompassIcon degrees={current.wind.directionDegrees} />
          </div>
        </div>

        <ConditionCell label="Humidity" value={`${current.humidity}%`} />
        <ConditionCell label="Feels Like" value={
          tempUnit === "F"
            ? `${Math.round((current.feelsLikeC * 9) / 5 + 32)}°F`
            : `${current.feelsLikeC}°C`
        } />
        <ConditionCell label="Pressure" value={`${current.pressureHpa} hPa`} />
        <ConditionCell label="Visibility" value={formatVisibility(current.visibilityKm, windUnit)} />
        <ConditionCell
          label="UV Index"
          value={`${current.uvIndex} · ${uvSeverity}`}
        />
        <ConditionCell label="Precipitation" value={`${current.precipitationProbability}%`} />
      </div>

      <style>{`
        .conditions-panel {
          background: var(--paper);
          color: var(--ink);
          padding: 0;
        }
        .conditions-panel__grid {
          display: grid;
          grid-template-columns: repeat(2, 1fr);
          gap: 1px;
          background: var(--line-dark);
          border: 1px solid var(--line-dark);
          border-radius: 14px;
          overflow: hidden;
          margin-bottom: 8px;
        }
        .conditions-cell {
          background: var(--paper);
          padding: 16px 18px;
        }
        .conditions-cell__label {
          font-family: 'IBM Plex Mono', monospace;
          font-size: 10px;
          letter-spacing: 0.08em;
          text-transform: uppercase;
          color: var(--ink-soft);
          margin-bottom: 6px;
        }
        .conditions-cell__value {
          font-family: 'Space Grotesk', sans-serif;
          font-weight: 700;
          font-size: 17px;
        }
      `}</style>
    </div>
  );
}

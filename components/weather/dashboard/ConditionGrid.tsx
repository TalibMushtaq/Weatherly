"use client";

/**
 * "At a glance" card: the current conditions that do not fit in the hero,
 * arranged as a calm hairline grid.
 */

import React from "react";
import type { NormalizedWeather } from "@/lib/weather/types";
import type { WindUnit } from "@/lib/weather/units";
import { formatWind, formatVisibility, uvLabel } from "@/lib/weather/units";
import { formatTime, type TimeFormat } from "@/lib/weather/format";

type CurrentWeather = NormalizedWeather["current"];
type DailyItem = NormalizedWeather["daily"][number];

export interface ConditionGridProps {
  current: CurrentWeather;
  /** Precipitation and astro times follow the hero's selected day */
  activeDay: DailyItem;
  windUnit: WindUnit;
  timezone: string;
  timeFormat: TimeFormat;
  confidence: NormalizedWeather["confidence"];
}

export function ConditionGrid({
  current,
  activeDay,
  windUnit,
  timezone,
  timeFormat,
  confidence,
}: ConditionGridProps) {
  return (
    <section className="stats-card">
      <div className="stats-head">
        <h2>At a glance</h2>
        <span className={`confidence confidence--${confidence}`}>{confidence} confidence</span>
      </div>

      <div className="stats-grid">
        <div className="item">
          <div className="l">Wind</div>
          <div className="v">{formatWind(current.wind.speedKmh, windUnit)}</div>
          <div className="s">{current.wind.directionLabel} · {current.wind.directionDegrees}°</div>
        </div>
        <div className="item">
          <div className="l">Humidity</div>
          <div className="v">{current.humidity}%</div>
          <div className="s">Relative</div>
        </div>
        <div className="item">
          <div className="l">Rain chance</div>
          <div className="v">{activeDay.precipitationProbability}%</div>
          <div className="s">Selected day</div>
        </div>
        <div className="item">
          <div className="l">Pressure</div>
          <div className="v">{current.pressureHpa}</div>
          <div className="s">hPa · MSL</div>
        </div>
        <div className="item">
          <div className="l">UV index</div>
          <div className="v">{current.uvIndex}</div>
          <div className="s">{uvLabel(current.uvIndex)}</div>
        </div>
        <div className="item">
          <div className="l">Visibility</div>
          <div className="v">{formatVisibility(current.visibilityKm, windUnit)}</div>
          <div className="s">Horizon</div>
        </div>
        <div className="item">
          <div className="l">Sunrise</div>
          <div className="v">{formatTime(activeDay.sunrise, timezone, timeFormat)}</div>
          <div className="s">Local</div>
        </div>
        <div className="item">
          <div className="l">Sunset</div>
          <div className="v">{formatTime(activeDay.sunset, timezone, timeFormat)}</div>
          <div className="s">Local</div>
        </div>
      </div>
    </section>
  );
}

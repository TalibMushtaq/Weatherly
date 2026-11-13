"use client";

/**
 * "8-day forecast" section head plus the horizontally scrollable card strip.
 * Cards keep a fixed min-width and snap so narrow screens swipe instead of wrap.
 */

import React from "react";
import type { NormalizedWeather } from "@/lib/weather/types";
import type { TempUnit } from "@/lib/weather/units";
import { ForecastCard } from "./ForecastCard";

type DailyItem = NormalizedWeather["daily"][number];

export interface ForecastSectionProps {
  daily: DailyItem[];
  timezone: string;
  tempUnit: TempUnit;
}

export function ForecastSection({ daily, timezone, tempUnit }: ForecastSectionProps) {
  const rangeMin = daily.length > 0 ? Math.min(...daily.map((day) => day.temperatureMinC)) : 0;
  const rangeMax = daily.length > 0 ? Math.max(...daily.map((day) => day.temperatureMaxC)) : 1;

  return (
    <>
      <div className="section-head">
        <div>
          <h2>8-day forecast</h2>
          <span>Tap a day for the full breakdown</span>
        </div>
        <span className="section-head-meta">{daily.length} days · multi-source</span>
      </div>

      <div className="day-cards">
        {daily.map((day, index) => (
          <ForecastCard
            key={day.date}
            day={day}
            index={index}
            timezone={timezone}
            tempUnit={tempUnit}
            rangeMin={rangeMin}
            rangeMax={rangeMax}
          />
        ))}
      </div>    </>
  );
}

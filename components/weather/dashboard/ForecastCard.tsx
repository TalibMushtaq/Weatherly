"use client";

/**
 * Single forecast card: day label, condition icon, high/low, a relative range
 * bar across the 8-day window, and precipitation chance.
 */

import React from "react";
import Link from "next/link";
import type { NormalizedWeather } from "@/lib/weather/types";
import type { TempUnit } from "@/lib/weather/units";
import { tempValue } from "@/lib/weather/units";
import { CONDITION_ICON_COLOR, ConditionIcon } from "@/lib/weather/icons";
import type { ConditionCode } from "@/lib/weather/icons";
import { formatDayLabel } from "@/lib/weather/format";

type DailyItem = NormalizedWeather["daily"][number];

export interface ForecastCardProps {
  day: DailyItem;
  index: number;
  timezone: string;
  tempUnit: TempUnit;
  rangeMin: number;
  rangeMax: number;
}

export function ForecastCard({
  day,
  index,
  timezone,
  tempUnit,
  rangeMin,
  rangeMax,
}: ForecastCardProps) {
  const code = (day.condition.code ?? "clear") as ConditionCode;
  const color = CONDITION_ICON_COLOR[code] ?? "#C6432A";
  const span = Math.max(1, rangeMax - rangeMin);
  const left = ((day.temperatureMinC - rangeMin) / span) * 100;
  const width = Math.max(8, ((day.temperatureMaxC - day.temperatureMinC) / span) * 100);

  return (
    <Link href={`/day/${index}`} className="day-card">
      <div className="day-card-top">
        <span className="d">{formatDayLabel(day.date, timezone)}</span>
        <span className="day-rain">{day.precipitationProbability}%</span>
      </div>

      <div className="day-icon">
        <ConditionIcon code={code} color={color} size={44} />
      </div>

      <div className="day-temps">
        <span className="hi">{tempValue(day.temperatureMaxC, tempUnit)}°</span>
        <span className="lo">{tempValue(day.temperatureMinC, tempUnit)}°</span>
      </div>

      <div className="day-range" aria-hidden="true">
        <span className="day-range-fill" style={{ left: `${left}%`, width: `${width}%` }} />
      </div>

      <div className="c">{day.condition.label}</div>
    </Link>
  );
}

"use client";

/**
 * components/weather/dashboard/WeatherSummary.tsx
 *
 * Atmospheric hero card. The condition palette supplies a layered gradient and
 * ink color via data attributes; the temperature uses the editorial serif face
 * while all controls stay in the UI sans/mono stack.
 */

import React from "react";
import type { NormalizedWeather } from "@/lib/weather/types";
import type { TempUnit } from "@/lib/weather/units";
import { formatWind, tempValue } from "@/lib/weather/units";
import { CONDITION_ICON_COLOR, CONDITION_PALETTE, ConditionIcon } from "@/lib/weather/icons";
import type { ConditionCode } from "@/lib/weather/icons";
import { formatCalendarDate } from "@/lib/weather/format";

type DailyItem = NormalizedWeather["daily"][number];
type CurrentWeather = NormalizedWeather["current"];
type LocationInfo = NormalizedWeather["location"];

export type HeroDayKey = "today" | "tomorrow";

export interface WeatherSummaryProps {
  day: DailyItem;
  current: CurrentWeather;
  location: LocationInfo;
  tempUnit: TempUnit;
  windUnit: "kmh" | "mph";
  activeTab: HeroDayKey;
  onTabChange: (tab: HeroDayKey) => void;
  isNight: boolean;
}

export function WeatherSummary({
  day,
  current,
  location,
  tempUnit,
  windUnit,
  activeTab,
  onTabChange,
  isNight,
}: WeatherSummaryProps) {
  const conditionCode = (day.condition.code ?? "clear") as ConditionCode;
  const palette = CONDITION_PALETTE[conditionCode] ?? "sunny";
  const iconColor = isNight && conditionCode === "clear"
    ? "#F3D9A4"
    : CONDITION_ICON_COLOR[conditionCode] ?? "#C6432A";

  const formattedDate = formatCalendarDate(day.date).toLowerCase();
  const mainTemp = activeTab === "today" ? current.temperatureC : day.temperatureMaxC;
  const tempLabel = activeTab === "today" ? "Now" : "Forecast high";

  return (
    <section
      className="hero-card"
      data-palette={palette}
      data-night={isNight ? "true" : "false"}
      aria-label={`${location.name} ${day.condition.label}, ${mainTemp} degrees ${tempUnit}`}
    >
      <div className="hero-orbs" aria-hidden="true" />
      <div className="hero-grid-lines" aria-hidden="true" />

      <div className="hero-top">
        <div className="hero-daytabs" role="tablist" aria-label="Forecast day">
          <button
            role="tab"
            aria-selected={activeTab === "today"}
            className={activeTab === "today" ? "active" : ""}
            onClick={() => onTabChange("today")}
          >
            Today
          </button>
          <button
            role="tab"
            aria-selected={activeTab === "tomorrow"}
            className={activeTab === "tomorrow" ? "active" : ""}
            onClick={() => onTabChange("tomorrow")}
          >
            Tomorrow
          </button>
        </div>
        <div className="hero-condition">
          <span className="hero-condition-dot" aria-hidden="true" />
          {day.condition.label}
        </div>
      </div>

      <div className="hero-main">
        <div className="hero-location">
          <span className="hero-eyebrow">{formattedDate}</span>
          <h2 className="hero-city">{location.name}</h2>
          <span className="hero-country">{location.country}</span>
        </div>
        <div className="hero-icon-wrap">
          <ConditionIcon code={conditionCode} color={iconColor} size={190} isNight={isNight} />
        </div>
      </div>

      <div className="hero-bottom">
        <div className="hero-temperature">
          <div className="hero-temp-row">
            <span className="hero-temp">{tempValue(mainTemp, tempUnit)}</span>
            <span className="hero-unit">°{tempUnit}</span>
          </div>
          <span className="hero-temp-label">{tempLabel}</span>
        </div>

        <div className="hero-facts">
          <div className="hero-fact">
            <span className="hero-fact-label">High / Low</span>
            <span className="hero-fact-value">
              {tempValue(day.temperatureMaxC, tempUnit)}° / {tempValue(day.temperatureMinC, tempUnit)}°
            </span>
          </div>
          <div className="hero-fact">
            <span className="hero-fact-label">Feels like</span>
            <span className="hero-fact-value">{tempValue(current.feelsLikeC, tempUnit)}°</span>
          </div>
          <div className="hero-fact">
            <span className="hero-fact-label">Wind</span>
            <span className="hero-fact-value">
              {current.wind.directionLabel} {formatWind(current.wind.speedKmh, windUnit)}
            </span>
          </div>
          <div className="hero-fact">
            <span className="hero-fact-label">Humidity</span>
            <span className="hero-fact-value">{current.humidity}%</span>
          </div>
        </div>
      </div>
    </section>
  );
}

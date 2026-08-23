"use client";

/**
 * components/weather/WeatherCard.tsx  — Task 11.2
 *
 * Primary weather card. Condition-palette background adapts to current weather.
 * Matches the .card / .hero / .conditions sections of weather-app.html.
 */

import React, { useState } from "react";
import type { NormalizedWeather } from "@/lib/weather/types";
import type { TempUnit, WindUnit } from "@/lib/weather/units";
import { formatTemp, formatWind, uvLabel } from "@/lib/weather/units";
import { ConditionIcon, CONDITION_PALETTE, CONDITION_ICON_COLOR } from "@/lib/weather/icons";
import type { ConditionCode } from "@/lib/weather/icons";

/** Brand mark SVG — small mountain/sun logo from weather-app.html */
function BrandMark() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 160 160"
      aria-hidden="true"
      style={{ display: "block", flexShrink: 0 }}
    >
      <circle cx="90" cy="55" r="26" fill="var(--rust)" />
      <path d="M10,138 L48,50 L90,100 L132,50 L150,138 Z" fill="var(--rust)" />
    </svg>
  );
}

function ChevronRight() {
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
      <path d="M9 6l6 6-6 6" />
    </svg>
  );
}

function SearchIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
      <circle cx="11" cy="11" r="7" />
      <line x1="21" y1="21" x2="16.2" y2="16.2" />
    </svg>
  );
}

function DbIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <ellipse cx="12" cy="5" rx="8" ry="3" />
      <path d="M4 5v14c0 1.7 3.6 3 8 3s8-1.3 8-3V5" />
      <path d="M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3" />
    </svg>
  );
}

function formatDate(timezone: string): string {
  try {
    return new Intl.DateTimeFormat("en-US", {
      weekday: "long",
      day: "numeric",
      month: "short",
      timeZone: timezone,
    })
      .format(new Date())
      .toLowerCase()
      .replace(",", "");
  } catch {
    return new Date().toDateString().toLowerCase();
  }
}

export interface WeatherCardProps {
  weather: NormalizedWeather;
  tempUnit: TempUnit;
  windUnit: WindUnit;
  onSearchClick?: () => void;
  onSourceDataClick?: () => void;
  onViewDetailClick?: () => void;
  activeTab?: "today" | "8days";
  onTabChange?: (tab: "today" | "8days") => void;
}

export function WeatherCard({
  weather,
  tempUnit,
  windUnit,
  onSearchClick,
  onSourceDataClick,
  onViewDetailClick,
  activeTab = "today",
  onTabChange,
}: WeatherCardProps) {
  const { location, current } = weather;
  const conditionCode = (current.condition.code ?? "clear") as ConditionCode;
  const palette = CONDITION_PALETTE[conditionCode] ?? "sunny";
  const iconColor = CONDITION_ICON_COLOR[conditionCode] ?? "#C6432A";

  return (
    <div className="weather-card">
      {/* Topbar */}
      <div className="weather-card__topbar">
        <div className="weather-card__tabs">
          <button
            className={`weather-card__tab${activeTab === "today" ? " weather-card__tab--active" : ""}`}
            style={activeTab === "today" ? {} : { opacity: 0.5 }}
            onClick={() => onTabChange?.("today")}
          >
            Today
          </button>
          <button
            className={`weather-card__tab${activeTab === "8days" ? " weather-card__tab--active" : ""}`}
            style={activeTab === "8days" ? {} : { opacity: 0.5 }}
            onClick={() => onTabChange?.("8days")}
          >
            8 Days
          </button>
        </div>
        <div className="weather-card__actions">
          <button
            className="weather-card__icon-btn"
            style={{ borderColor: `var(--${palette}-line)` }}
            onClick={onSearchClick}
            aria-label="Search a city"
          >
            <SearchIcon />
          </button>
          <button
            className="weather-card__icon-btn"
            style={{ borderColor: `var(--${palette}-line)` }}
            onClick={onSourceDataClick}
            aria-label="View source data"
          >
            <DbIcon />
          </button>
        </div>
      </div>

      {/* Hairline */}
      <div className="weather-card__hairline" style={{ background: `var(--${palette}-line)` }} />

      {/* Hero */}
      <div className="weather-card__hero">
        <div className="weather-card__hero-meta">
          <div className="weather-card__date-block">
            <div className="weather-card__date">{formatDate(location.timezone)}</div>
            <div className="weather-card__city">{location.name}</div>
            <div className="weather-card__country">{location.country}</div>
          </div>
          <div className="weather-card__condition-word">
            {current.condition.label}
          </div>
        </div>

        <div className="weather-card__icon-wrap">
          <ConditionIcon code={conditionCode} color={iconColor} size={200} />
        </div>

        <div className="weather-card__temp-row">
          <div className="weather-card__temp-main">
            <div className="weather-card__temp">
              {tempUnit === "F"
                ? Math.round((current.temperatureC * 9) / 5 + 32)
                : current.temperatureC}
              <sup>°{tempUnit}</sup>
            </div>
            <div className="weather-card__feels-like">
              Feels like
              <span className="weather-card__feels-like-val">
                {tempUnit === "F"
                  ? Math.round((current.feelsLikeC * 9) / 5 + 32)
                  : current.feelsLikeC}
                °
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Conditions strip */}
      <div className="weather-card__conditions" style={{ background: `var(--${palette}-line)` }}>
        <div className="weather-card__cond-item" style={{ background: `var(--${palette}-bg)` }}>
          <div className="weather-card__cond-label">Wind</div>
          <div className="weather-card__cond-value">
            {formatWind(current.wind.speedKmh, windUnit)} {current.wind.directionLabel}
          </div>
        </div>
        <div className="weather-card__cond-item" style={{ background: `var(--${palette}-bg)` }}>
          <div className="weather-card__cond-label">Humidity</div>
          <div className="weather-card__cond-value">{current.humidity}%</div>
        </div>
        <div className="weather-card__cond-item" style={{ background: `var(--${palette}-bg)` }}>
          <div className="weather-card__cond-label">Precip.</div>
          <div className="weather-card__cond-value">{current.precipitationProbability}%</div>
        </div>
        <button
          className="weather-card__detail-btn"
          style={{ background: `var(--${palette}-bg)`, color: "var(--rust)" }}
          onClick={onViewDetailClick}
        >
          <span>View full details</span>
          <ChevronRight />
        </button>
      </div>

      <style>{`
        .weather-card {
          position: relative;
          display: flex;
          flex-direction: column;
          flex: 1;
        }
        .weather-card__topbar {
          display: flex;
          align-items: center;
          justify-content: space-between;
          padding: 22px 22px 14px;
        }
        .weather-card__tabs {
          display: flex;
          gap: 18px;
          font-family: 'IBM Plex Mono', monospace;
          font-size: 12.5px;
          letter-spacing: 0.03em;
        }
        .weather-card__tab {
          background: none;
          border: none;
          cursor: pointer;
          color: inherit;
          padding: 4px 0;
          position: relative;
          font-family: inherit;
          font-size: inherit;
          letter-spacing: inherit;
          transition: opacity 0.3s ease;
        }
        .weather-card__tab--active::after {
          content: "";
          position: absolute;
          left: 0; right: 0; bottom: -3px;
          height: 2px;
          background: currentColor;
        }
        .weather-card__actions {
          display: flex;
          gap: 8px;
        }
        .weather-card__icon-btn {
          background: none;
          border: 1px solid;
          border-radius: 999px;
          width: 34px; height: 34px;
          display: flex; align-items: center; justify-content: center;
          cursor: pointer;
          color: inherit;
          transition: border-color 0.6s ease;
        }
        .weather-card__hairline {
          height: 1px;
          margin: 0 22px 20px;
          transition: background 0.6s ease;
        }
        .weather-card__hero {
          position: relative;
          flex: 1;
          padding: 0 22px 26px;
          display: flex;
          flex-direction: column;
          min-height: 420px;
        }
        .weather-card__hero-meta {
          display: flex;
          justify-content: space-between;
          align-items: flex-start;
        }
        .weather-card__date {
          font-family: 'IBM Plex Mono', monospace;
          font-size: 11.5px;
          letter-spacing: 0.05em;
          text-transform: lowercase;
          opacity: 0.65;
          margin-bottom: 6px;
        }
        .weather-card__city {
          font-family: 'Space Grotesk', sans-serif;
          font-weight: 700;
          font-size: 30px;
          line-height: 1.02;
        }
        .weather-card__country {
          font-family: 'Inter', sans-serif;
          font-size: 13px;
          opacity: 0.6;
          margin-top: 2px;
        }
        .weather-card__condition-word {
          font-family: 'Space Grotesk', sans-serif;
          font-weight: 700;
          font-size: 34px;
          letter-spacing: 0.02em;
          writing-mode: vertical-rl;
          transform: rotate(180deg);
          white-space: nowrap;
          opacity: 0.92;
        }
        .weather-card__icon-wrap {
          flex: 1;
          display: flex;
          align-items: center;
          justify-content: center;
          padding: 10px 0;
        }
        .weather-card__temp-row {
          display: flex;
          align-items: flex-end;
          justify-content: space-between;
        }
        .weather-card__temp-main {
          display: flex;
          align-items: flex-end;
          gap: 14px;
        }
        .weather-card__temp {
          font-family: 'Space Grotesk', sans-serif;
          font-weight: 700;
          font-size: 72px;
          line-height: 0.9;
          letter-spacing: -0.01em;
        }
        .weather-card__temp sup {
          font-size: 28px;
          font-weight: 500;
          margin-left: 2px;
          vertical-align: super;
          top: -0.6em;
        }
        .weather-card__feels-like {
          font-family: 'IBM Plex Mono', monospace;
          font-size: 11px;
          line-height: 1.4;
          opacity: 0.6;
          margin-bottom: 10px;
          white-space: nowrap;
        }
        .weather-card__feels-like-val {
          display: block;
          font-family: 'Space Grotesk', sans-serif;
          font-weight: 700;
          font-size: 15px;
          opacity: 1;
        }
        .weather-card__conditions {
          display: grid;
          grid-template-columns: repeat(3, 1fr);
          gap: 1px;
        }
        .weather-card__cond-item {
          padding: 16px 18px;
        }
        .weather-card__cond-label {
          font-family: 'IBM Plex Mono', monospace;
          font-size: 10px;
          letter-spacing: 0.1em;
          text-transform: uppercase;
          color: var(--ink-soft);
          margin-bottom: 6px;
        }
        .weather-card__cond-value {
          font-family: 'Space Grotesk', sans-serif;
          font-weight: 700;
          font-size: 16px;
        }
        .weather-card__detail-btn {
          grid-column: 1 / -1;
          background: none;
          border: none;
          display: flex;
          align-items: center;
          justify-content: space-between;
          padding: 14px 18px;
          font-family: 'IBM Plex Mono', monospace;
          font-size: 11px;
          letter-spacing: 0.06em;
          text-transform: uppercase;
          cursor: pointer;
          transition: opacity 0.2s ease;
          width: 100%;
        }
        .weather-card__detail-btn:hover { opacity: 0.65; }
        @media (max-width: 420px) {
          .weather-card__temp { font-size: 60px; }
          .weather-card__condition-word { font-size: 26px; }
        }
      `}</style>
    </div>
  );
}

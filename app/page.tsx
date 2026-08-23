"use client";

import React, { useState } from "react";
import { useAppState } from "@/components/AppState";
import { CONDITION_ICON_COLOR, CONDITION_PALETTE, ConditionIcon } from "@/lib/weather/icons";
import type { ConditionCode } from "@/lib/weather/icons";
import { tempValue, formatWind, uvLabel } from "@/lib/weather/units";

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

export default function ForecastPage() {
  const { weather, tempUnit, windUnit, loading, error, alerts } = useAppState();
  const [heroDayKey, setHeroDayKey] = useState<"today" | "tomorrow">("today");

  if (!weather) {
    return (
      <div className="flex-1 flex items-center justify-center p-8 text-center text-[var(--ink-soft)] text-sm font-ibm-plex-mono">
        {loading ? "Fetching weather forecast..." : error ? `Error: ${error}` : "No weather data loaded."}
      </div>
    );
  }

  const { location, current, daily } = weather;
  
  const todayForecast = daily[0];
  const tomorrowForecast = daily[1];
  const activeForecast = heroDayKey === "today" ? todayForecast : tomorrowForecast;

  const conditionCode = (activeForecast.condition.code ?? "clear") as ConditionCode;
  const palette = CONDITION_PALETTE[conditionCode] ?? "sunny";
  const iconColor = CONDITION_ICON_COLOR[conditionCode] ?? "#C6432A";

  const hasAlerts = alerts.length > 0;
  const severeAlert = alerts.find(a => a.severity === "warning");

  const now = new Date();
  const formattedDate = new Intl.DateTimeFormat("en-US", {
    weekday: "long", day: "numeric", month: "short", timeZone: location.timezone
  }).format(now);
  const timeOfDay = now.getHours() >= 12 ? (now.getHours() >= 17 ? "evening" : "afternoon") : "morning";

  return (
    <div className="view" id="viewForecast">
      <div className="topbar">
        <div>
          <h1>Good {timeOfDay}</h1>
          <div className="sub">{formattedDate.toLowerCase()} · {location.name?.toLowerCase()}, {(location.countryCode || location.country || "").toLowerCase()}</div>
        </div>
        <div className="search-field">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"><circle cx="11" cy="11" r="7"/><line x1="21" y1="21" x2="16.2" y2="16.2"/></svg>
          <input type="text" placeholder="Search a city" />
        </div>
      </div>

      <div className="hero-grid">
        <div 
          className="hero-card" 
          style={{ 
            background: `var(--${palette}-bg)`, 
            color: ["rain", "stormy", "windy", "thunderstorm"].includes(palette) ? "#F1EBDA" : "#16130E" 
          }}
        >
          <div className="hero-top">
            <div className="hero-daytabs">
              <button 
                className={heroDayKey === "today" ? "active" : ""} 
                onClick={() => setHeroDayKey("today")}
              >
                Today
              </button>
              <button 
                className={heroDayKey === "tomorrow" ? "active" : ""} 
                onClick={() => setHeroDayKey("tomorrow")}
              >
                Tomorrow
              </button>
            </div>
            <div className="hero-condition">
              {activeForecast.condition.label}
            </div>
          </div>
          <div className="hero-meta">
            <div>
              <div className="date">
                {new Intl.DateTimeFormat("en-US", { weekday: "long", day: "numeric", month: "short", timeZone: location.timezone }).format(new Date(activeForecast.date)).toLowerCase()}
              </div>
              <div className="city">{location.name}</div>
              <div className="country">{location.country}</div>
            </div>
          </div>
          <div className="hero-body">
            <ConditionIcon code={conditionCode} color={iconColor} size={150} />
            <div className="hero-temps">
              {/* tempValue returns the bare number; formatTemp would double the °/unit with the <sup> below */}
              <div className="hero-temp">
                {tempValue(activeForecast.temperatureMaxC, tempUnit)}<sup>°{tempUnit}</sup>
              </div>
              <div className="hero-feels">
                Feels like {tempValue(activeForecast.temperatureMinC, tempUnit)}°
              </div>
              {hasAlerts && (
                <div className="hero-alert">
                  ⚠ {severeAlert ? severeAlert.title : alerts[0].title}
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="stats-card">
          <h2>Current conditions</h2>
          <div className="stats-grid">
            <div className="item"><div className="l">Wind</div><div className="v">{current.wind.directionLabel} {formatWind(current.wind.speedKmh, windUnit)}</div></div>
            <div className="item"><div className="l">Humidity</div><div className="v">{current.humidity}%</div></div>
            <div className="item"><div className="l">Precipitation</div><div className="v">{activeForecast.precipitationProbability}%</div></div>
            <div className="item"><div className="l">Pressure</div><div className="v">{current.pressureHpa} hPa</div></div>
            <div className="item"><div className="l">UV index</div><div className="v">{current.uvIndex} · {uvLabel(current.uvIndex)}</div></div>
            <div className="item"><div className="l">Visibility</div><div className="v">{current.visibilityKm} km</div></div>
            <div className="item"><div className="l">Sunrise</div><div className="v">{formatTime(activeForecast.sunrise, location.timezone)}</div></div>
            <div className="item"><div className="l">Sunset</div><div className="v">{formatTime(activeForecast.sunset, location.timezone)}</div></div>
          </div>
        </div>
      </div>

      <div className="section-head">
        <h2>8-day forecast</h2>
        <span>click a day for full detail</span>
      </div>
      
      <div className="day-cards">
        {daily.map((day) => {
          const code = (day.condition.code ?? "clear") as ConditionCode;
          const color = CONDITION_ICON_COLOR[code] ?? "#C6432A";
          
          return (
            <a key={day.date} href={`/day/${daily.indexOf(day)}`} className="day-card">
              <div className="d">{formatDayLabel(day.date, location.timezone)}</div>
              <ConditionIcon code={code} color={color} size={38} />
              <div className="t">{tempValue(day.temperatureMaxC, tempUnit)}°</div>
              <div className="c">{day.condition.label}</div>
            </a>
          );
        })}
      </div>
    </div>
  );
}

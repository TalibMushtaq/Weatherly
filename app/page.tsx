"use client";

/**
 * app/page.tsx  — forecast dashboard
 *
 * Composition root only: pulls the shared weather payload from AppState and lays
 * out the dashboard sections. All markup lives in components/weather/dashboard/*;
 * no data fetching happens here beyond the single useAppState() context.
 */

import React, { useState } from "react";
import { useAppState } from "@/components/AppState";
import { WeatherHeader } from "@/components/weather/dashboard/WeatherHeader";
import {
  WeatherSummary,
  type HeroDayKey,
} from "@/components/weather/dashboard/WeatherSummary";
import { ConditionGrid } from "@/components/weather/dashboard/ConditionGrid";
import { ForecastSection } from "@/components/weather/dashboard/ForecastSection";
import { TemperatureTrend } from "@/components/weather/dashboard/TemperatureTrend";
import { SunArc } from "@/components/weather/dashboard/SunArc";
import { DashboardSkeleton } from "@/components/weather/dashboard/DashboardSkeleton";
import { isNightNow } from "@/lib/weather/format";

export default function ForecastPage() {
  const {
    weather,
    tempUnit,
    windUnit,
    timeFormat,
    defaultHeroDay,
    loading,
    error,
    reloadWeather,
  } = useAppState();
  // The saved default applies until the user picks a tab for this session;
  // deriving it avoids an effect that copies settings into local state.
  const [heroOverride, setHeroOverride] = useState<HeroDayKey | null>(null);
  const heroDayKey: HeroDayKey = heroOverride ?? defaultHeroDay;

  if (!weather) {
    if (loading) return <DashboardSkeleton />;

    return (
      <div className="empty-state" style={{ margin: "8vh auto" }}>
        <p>{error ?? "No weather data loaded."}</p>
        {error && (
          <button className="retry-button" onClick={reloadWeather}>
            Try again
          </button>
        )}
      </div>
    );
  }

  const { location, current, daily } = weather;

  const todayForecast = daily[0];
  const tomorrowForecast = daily[1];
  const activeForecast = heroDayKey === "today" ? todayForecast : tomorrowForecast;

  if (!activeForecast) {
    return (
      <div className="flex-1 flex items-center justify-center p-8 text-center text-[var(--ink-soft)] text-sm font-ibm-plex-mono">
        Forecast data is incomplete for this location.
      </div>
    );
  }

  const now = new Date();
  const formattedDate = new Intl.DateTimeFormat("en-US", {
    weekday: "long", day: "numeric", month: "short", timeZone: location.timezone,
  }).format(now);
  // Greeting must follow the location's local clock, not the visitor's.
  const localHour = Number(
    new Intl.DateTimeFormat("en-US", {
      hour: "numeric",
      hour12: false,
      timeZone: location.timezone,
    }).format(now)
  );
  const timeOfDay = localHour >= 17 ? "evening" : localHour >= 12 ? "afternoon" : "morning";
  const isNight = heroDayKey === "today" && isNightNow(daily[0], location.timezone);

  return (
    <div className="view" id="viewForecast">
      <WeatherHeader
        greeting={`Good ${timeOfDay}`}
        dateLine={formattedDate.toLowerCase()}
        locationLine={`${location.name?.toLowerCase()}, ${(location.countryCode || location.country || "").toLowerCase()}`}
      />

      <div className="hero-grid">
        <WeatherSummary
          day={activeForecast}
          current={current}
          location={location}
          tempUnit={tempUnit}
          windUnit={windUnit}
          activeTab={heroDayKey}
          onTabChange={setHeroOverride}
          isNight={isNight}
        />

        <ConditionGrid
          current={current}
          activeDay={activeForecast}
          windUnit={windUnit}
          timezone={location.timezone}
          timeFormat={timeFormat}
          confidence={weather.confidence}
        />
      </div>

      <div className="insight-grid">
        <TemperatureTrend daily={daily} timezone={location.timezone} tempUnit={tempUnit} />
        <SunArc
          day={activeForecast}
          timezone={location.timezone}
          timeFormat={timeFormat}
          isNight={isNight}
          nowMs={now.getTime()}
        />
      </div>

      <ForecastSection daily={daily} timezone={location.timezone} tempUnit={tempUnit} />
    </div>
  );
}

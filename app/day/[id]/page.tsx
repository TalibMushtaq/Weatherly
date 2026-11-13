"use client";

import React, { use, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAppState } from "@/components/AppState";
import { CONDITION_ICON_COLOR, ConditionIcon } from "@/lib/weather/icons";
import type { ConditionCode } from "@/lib/weather/icons";
import { tempValue } from "@/lib/weather/units";
import {
  formatCalendarDate,
  formatDayLabel,
  formatTime,
  isNightNow,
} from "@/lib/weather/format";

export default function DayDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const router = useRouter();
  const { id } = use(params);
  const { weather, tempUnit, timeFormat, loading, error } = useAppState();

  const dayIndex = /^\d+$/.test(id) ? Number.parseInt(id, 10) : Number.NaN;
  const day = Number.isNaN(dayIndex) ? undefined : weather?.daily[dayIndex];

  // Redirect outside render: calling router.replace during render mutates the
  // router while React is still rendering, which logs a warning and can loop.
  useEffect(() => {
    if (weather && !day) router.replace("/");
  }, [weather, day, router]);

  if (!weather) {
    return (
      <div className="empty-state" style={{ margin: "40px auto" }}>
        <p>{loading ? "Loading forecast..." : error ?? "No forecast available."}</p>
      </div>
    );
  }

  if (!day) return null;

  const conditionCode = (day.condition.code ?? "clear") as ConditionCode;
  const iconColor = CONDITION_ICON_COLOR[conditionCode] ?? "#C6432A";
  const isToday = formatDayLabel(day.date, weather.location.timezone) === "Today";
  const isNight = isToday && isNightNow(day, weather.location.timezone);

  return (
    <div className="modal-overlay" onClick={() => router.back()}>
      <div className="modal" onClick={(event) => event.stopPropagation()}>
        <div className="modal-head">
          <div>
            <div className="eyebrow">{formatDayLabel(day.date, weather.location.timezone)}</div>
            <h2>{formatCalendarDate(day.date)}</h2>
          </div>
          <button className="modal-close" onClick={() => router.back()} aria-label="Close day detail">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
          </button>
        </div>

        <div className="modal-body">
          <div className="modal-hero">
            <ConditionIcon code={conditionCode} color={iconColor} size={100} isNight={isNight} />
            <div>
              {/* tempValue returns the bare number so the <sup> owns the single °/unit */}
              <div className="mh-temp">{tempValue(day.temperatureMaxC, tempUnit)}<sup>°{tempUnit}</sup></div>
              <div className="mh-feels">Low of {tempValue(day.temperatureMinC, tempUnit)}°</div>
            </div>
          </div>

          <div className="stats-grid">
            <div className="item"><div className="l">Condition</div><div className="v capitalize">{day.condition.label}</div></div>
            <div className="item"><div className="l">Precipitation</div><div className="v">{day.precipitationProbability}%</div></div>
            <div className="item"><div className="l">Sunrise</div><div className="v">{formatTime(day.sunrise, weather.location.timezone, timeFormat)}</div></div>
            <div className="item"><div className="l">Sunset</div><div className="v">{formatTime(day.sunset, weather.location.timezone, timeFormat)}</div></div>
            <div className="item"><div className="l">Confidence</div><div className="v capitalize">{day.confidence}</div></div>
          </div>
        </div>
      </div>
    </div>
  );
}

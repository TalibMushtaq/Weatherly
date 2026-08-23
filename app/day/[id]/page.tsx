"use client";

import React, { use } from "react";
import { useRouter } from "next/navigation";
import { useAppState } from "@/components/AppState";
import { CONDITION_ICON_COLOR, ConditionIcon } from "@/lib/weather/icons";
import type { ConditionCode } from "@/lib/weather/icons";
import { tempValue } from "@/lib/weather/units";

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

export default function DayDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const router = useRouter();
  const { id } = use(params);
  const { weather, tempUnit } = useAppState();
  
  if (!weather) return null;
  
  const dayIndex = parseInt(id, 10);
  const day = weather.daily[dayIndex];
  if (!day) {
    router.replace("/");
    return null;
  }

  const conditionCode = (day.condition.code ?? "clear") as ConditionCode;
  const iconColor = CONDITION_ICON_COLOR[conditionCode] ?? "#C6432A";
  const formattedDate = new Intl.DateTimeFormat("en-US", {
    weekday: "long", day: "numeric", month: "short", timeZone: weather.location.timezone
  }).format(new Date(day.date));

  return (
    <div className="modal-overlay" onClick={() => router.back()}>
      <div className="modal" onClick={e => e.stopPropagation()}>
        <div className="modal-head">
          <div>
            <div className="eyebrow">{formatDayLabel(day.date, weather.location.timezone)}</div>
            <h2>{formattedDate}</h2>
          </div>
          <button className="modal-close" onClick={() => router.back()}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
          </button>
        </div>
        
        <div className="modal-body">
          <div className="modal-hero">
            <ConditionIcon code={conditionCode} color={iconColor} size={100} />
            <div>
            {/* tempValue returns the bare number; formatTemp would double the °/unit with the <sup> below */}
            <div className="mh-temp">{tempValue(day.temperatureMaxC, tempUnit)}<sup>°{tempUnit}</sup></div>
            <div className="mh-feels">Low of {tempValue(day.temperatureMinC, tempUnit)}°</div>
            </div>
          </div>
          
          <div className="stats-grid">
            <div className="item"><div className="l">Condition</div><div className="v capitalize">{day.condition.label}</div></div>
            <div className="item"><div className="l">Precipitation</div><div className="v">{day.precipitationProbability}%</div></div>
            <div className="item"><div className="l">Sunrise</div><div className="v">{formatTime(day.sunrise, weather.location.timezone)}</div></div>
            <div className="item"><div className="l">Sunset</div><div className="v">{formatTime(day.sunset, weather.location.timezone)}</div></div>
          </div>
          
          <div className="modal-actions">
            <button>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z"/><line x1="4" y1="22" x2="4" y2="15"/></svg>
              Share forecast
            </button>
            <button>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10"/><path d="M12 8v4l3 3"/></svg>
              Set reminder
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

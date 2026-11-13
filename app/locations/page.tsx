"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useAppState } from "@/components/AppState";
import { CONDITION_ICON_COLOR, ConditionIcon } from "@/lib/weather/icons";
import type { ConditionCode } from "@/lib/weather/icons";
import { tempValue } from "@/lib/weather/units";
import { LocationSearch } from "@/components/locations/LocationSearch";
import { getWeather } from "@/lib/client/api";
import type { SavedLocation } from "@/lib/client/storage";
import { isNightNow } from "@/lib/weather/format";

type LocationSummary = {
  temperatureC: number;
  conditionCode: ConditionCode;
  isNight: boolean;
};

export default function LocationsPage() {
  const router = useRouter();
  const {
    savedLocations,
    activeLocationKey,
    handleAddCandidate,
    handleRemoveLocation,
    setActiveLocationKey,
    tempUnit,
    weather,
  } = useAppState();
  const [search, setSearch] = useState("");
  const [summaries, setSummaries] = useState<Record<string, LocationSummary | null>>({});

  const filtered = savedLocations.filter((loc) => {
    const query = search.toLowerCase();
    return (
      loc.name.toLowerCase().includes(query) ||
      (loc.country ?? "").toLowerCase().includes(query)
    );
  });

  // The dashboard only fetches the active location; load compact summaries for
  // the rest so saved cards do not display fabricated conditions.
  useEffect(() => {
    if (savedLocations.length === 0) return;

    const controller = new AbortController();
    let active = true;

    Promise.all(
      savedLocations.map(async (loc: SavedLocation) => {
        try {
          const data = await getWeather(loc.key, controller.signal);
          return [
            loc.key,
            {
              temperatureC: data.current.temperatureC,
              conditionCode: data.current.condition.code as ConditionCode,
              isNight: data.daily[0] ? isNightNow(data.daily[0], data.location.timezone) : false,
            },
          ] as const;
        } catch {
          return [loc.key, null] as const;
        }
      })
    ).then((entries) => {
      if (active) setSummaries(Object.fromEntries(entries));
    });

    return () => {
      active = false;
      controller.abort();
    };
  }, [savedLocations]);

  return (
    <div className="view" id="viewLocations">
      <div className="page-head">
        <h1>Locations</h1>
        <div className="sub">{savedLocations.length} saved</div>
      </div>

      <div className="locations-toolbar">
        <div className="search-field">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"><circle cx="11" cy="11" r="7"/><line x1="21" y1="21" x2="16.2" y2="16.2"/></svg>
          <input
            type="text"
            placeholder="Filter saved locations"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </div>
        <div className="locations-search">
          <LocationSearch
            onSelect={async (candidate) => {
              await handleAddCandidate(candidate);
              setSearch("");
            }}
          />
        </div>
      </div>

      <div className="loc-grid">
        {filtered.map((loc) => {
          const isCurrent = loc.key === activeLocationKey;
          const summary: LocationSummary | null | undefined =
            isCurrent && weather
              ? {
                  temperatureC: weather.current.temperatureC,
                  conditionCode: weather.current.condition.code as ConditionCode,
                  isNight: weather.daily[0]
                    ? isNightNow(weather.daily[0], weather.location.timezone)
                    : false,
                }
              : summaries[loc.key];

          const conditionCode = summary?.conditionCode ?? "clear";
          const iconColor = CONDITION_ICON_COLOR[conditionCode] ?? "#C6432A";
          const temperature = summary ? `${tempValue(summary.temperatureC, tempUnit)}°` : "…";

          return (
            <div
              key={loc.key}
              className={`loc-card ${isCurrent ? "current" : ""}`}
              onClick={() => {
                setActiveLocationKey(loc.key);
                router.push("/");
              }}
            >
              <span className="pin"></span>
              {summary ? (
                <ConditionIcon
                  code={conditionCode}
                  color={iconColor}
                  size={40}
                  isNight={summary.isNight}
                />
              ) : (
                <div style={{ width: 40, height: 40, marginBottom: 14 }} aria-hidden="true" />
              )}
              <div className="n">{loc.name}</div>
              <div className="c">{loc.country || loc.countryCode}</div>
              <div className="flex justify-between items-end">
                <div className="t">{temperature}</div>
                <button
                  onClick={(event) => {
                    event.stopPropagation();
                    handleRemoveLocation(loc.key);
                  }}
                  aria-label={`Remove ${loc.name}`}
                  style={{ background: "none", border: "none", cursor: "pointer", opacity: 0.5, padding: "4px" }}
                >
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                    <line x1="18" y1="6" x2="6" y2="18" />
                    <line x1="6" y1="6" x2="18" y2="18" />
                  </svg>
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

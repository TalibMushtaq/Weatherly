"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { useAppState } from "@/components/AppState";
import { CONDITION_ICON_COLOR, ConditionIcon } from "@/lib/weather/icons";
import type { ConditionCode } from "@/lib/weather/icons";
import { formatTemp } from "@/lib/weather/units";
import { LocationSearch } from "@/components/locations/LocationSearch";

export default function LocationsPage() {
  const router = useRouter();
  const { savedLocations, activeLocationKey, handleAddCandidate, handleRemoveLocation, setActiveLocationKey, tempUnit, weather } = useAppState();
  const [search, setSearch] = useState("");

  const filtered = savedLocations.filter(loc => 
    loc.name.toLowerCase().includes(search.toLowerCase()) || 
    loc.country.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="view" id="viewLocations">
      <div className="page-head">
        <h1>Locations</h1>
        <div className="sub">{savedLocations.length} saved</div>
      </div>
      
      {/* We reuse the old LocationSearch for the actual async location-adding functionality, 
          but styled to look like the desktop design search field if possible, 
          or we can just render the desktop search field for filtering, and put the LocationSearch below it */}
      <div className="flex gap-4 items-start mb-6">
        <div className="search-field" style={{ width: "320px" }}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"><circle cx="11" cy="11" r="7"/><line x1="21" y1="21" x2="16.2" y2="16.2"/></svg>
          <input 
            type="text" 
            placeholder="Filter saved locations" 
            value={search}
            onChange={e => setSearch(e.target.value)}
          />
        </div>
        <div style={{ width: "320px" }}>
          <LocationSearch 
            onSelect={async (candidate) => {
              await handleAddCandidate(candidate);
              setSearch("");
            }} 
          />
        </div>
      </div>

      <div className="loc-grid">
        {filtered.map(loc => {
          const isCurrent = loc.key === activeLocationKey;
          
          // If it's the currently active one, we know its weather from `weather` state
          let conditionCode: ConditionCode = "clear";
          let temp = "--";
          if (isCurrent && weather) {
            conditionCode = (weather.current.condition.code ?? "clear") as ConditionCode;
            temp = formatTemp(weather.current.temperatureC, tempUnit);
          } else {
            // For others, we'd ideally have cached temperatures, but since the mock
            // doesn't support batch fetching easily, we just show a default or placeholder
            conditionCode = "cloudy"; 
          }
          
          const iconColor = CONDITION_ICON_COLOR[conditionCode] ?? "#C6432A";

          return (
            <div 
              key={loc.key} 
              className={`loc-card ${isCurrent ? 'current' : ''}`}
              onClick={() => {
                setActiveLocationKey(loc.key);
                router.push("/");
              }}
            >
              <span className="pin"></span>
              <ConditionIcon code={conditionCode} color={iconColor} size={40} />
              <div className="n">{loc.name}</div>
              <div className="c">{loc.country}</div>
              <div className="flex justify-between items-end">
                <div className="t">{temp}°</div>
                <button 
                  onClick={(e) => {
                    e.stopPropagation();
                    handleRemoveLocation(loc.key);
                  }}
                  style={{ background: 'none', border: 'none', cursor: 'pointer', opacity: 0.5, padding: '4px' }}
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

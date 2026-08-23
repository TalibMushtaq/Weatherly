"use client";

import React from "react";
import { useAppState } from "@/components/AppState";

export default function NerdPage() {
  const { weather } = useAppState();

  const codeJson = weather 
    ? JSON.stringify({
        req_id: "req_8f72c91b",
        latency_ms: 142,
        cache_hit: true,
        resolved_coords: { lat: 35.6895, lon: 139.6917 },
        data: weather
      }, null, 2)
    : "{\n  \"status\": \"loading\"\n}";

  return (
    <div className="view" id="viewSource">
      <div className="page-head">
        <h1>Source data</h1>
        <div className="sub">telemetry &amp; providers</div>
      </div>

      <div className="resolved-card">
        <div className="resolved-badge">ACTIVE RESOLUTION</div>
        <div className="resolved-grid">
          <div><div className="l">Latitude</div><div className="v">35.6895° N</div></div>
          <div><div className="l">Longitude</div><div className="v">139.6917° E</div></div>
          <div><div className="l">Elevation</div><div className="v">40m</div></div>
          <div><div className="l">Station</div><div className="v">RJTI (14km)</div></div>
        </div>
        <div className="resolved-note">
          Coordinates resolved via Apple CoreLocation. Nearest primary station selected by inverse distance weighting.
        </div>
      </div>

      <div className="provider-grid">
        <div className="provider-card">
          <div className="provider-top">
            <div className="status-dot ok"></div>
            <div className="p-name">Open-Meteo</div>
            <div className="p-latency">42ms</div>
          </div>
          <div className="provider-stats">
            <div><span className="l">Role</span><span className="v">Primary</span></div>
            <div><span className="l">Models</span><span className="v">JMA, GFS</span></div>
            <div><span className="l">Resolution</span><span className="v">5km</span></div>
          </div>
          <div className="provider-updated">Updated 4m ago</div>
        </div>
        <div className="provider-card">
          <div className="provider-top">
            <div className="status-dot ok"></div>
            <div className="p-name">Apple Weather</div>
            <div className="p-latency">89ms</div>
          </div>
          <div className="provider-stats">
            <div><span className="l">Role</span><span className="v">Alerts only</span></div>
            <div><span className="l">Models</span><span className="v">DarkSky</span></div>
            <div><span className="l">Resolution</span><span className="v">Hyperlocal</span></div>
          </div>
          <div className="provider-updated">Updated 12m ago</div>
        </div>
        <div className="provider-card" style={{ opacity: 0.6 }}>
          <div className="provider-top">
            <div className="status-dot degraded"></div>
            <div className="p-name">AccuWeather</div>
            <div className="p-latency">timeout</div>
          </div>
          <div className="provider-stats">
            <div><span className="l">Role</span><span className="v">Fallback</span></div>
            <div><span className="l">Models</span><span className="v">Proprietary</span></div>
            <div><span className="l">Resolution</span><span className="v">10km</span></div>
          </div>
          <div className="provider-updated">Failing since 08:12 UTC</div>
        </div>
      </div>

      <div className="code-block">
        {codeJson}
      </div>
    </div>
  );
}

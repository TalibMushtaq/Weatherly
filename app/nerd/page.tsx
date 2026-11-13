"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useAppState } from "@/components/AppState";
import { ApiError, getSources } from "@/lib/client/api";
import type { ProviderSourceData } from "@/lib/weather/contract";
import { formatRelativeTime } from "@/lib/weather/format";
import { formatWind } from "@/lib/weather/units";

const PROVIDER_LABELS: Record<string, string> = {
  "open-meteo": "Open-Meteo",
  openweather: "OpenWeather",
  weatherapi: "WeatherAPI",
};

function formatCountdown(isoStr: string | null): string {  if (!isoStr) return "not scheduled";
  const diffMs = new Date(isoStr).getTime() - Date.now();
  if (!Number.isFinite(diffMs)) return "not scheduled";
  if (diffMs <= 0) return "due now";

  const minutes = Math.ceil(diffMs / 60_000);
  if (minutes < 60) return `in ${minutes}m`;
  return `in ${Math.floor(minutes / 60)}h ${minutes % 60}m`;
}

export default function NerdPage() {
  const { activeLocationKey, tempUnit, windUnit } = useAppState();
  const [data, setData] = useState<ProviderSourceData | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reloadToken, setReloadToken] = useState(0);

  const reload = useCallback(() => setReloadToken((token) => token + 1), []);

  useEffect(() => {
    if (!activeLocationKey) return;

    const controller = new AbortController();

    async function load() {
      setLoading(true);
      setError(null);

      try {
        const sources = await getSources(activeLocationKey!, controller.signal);
        if (!controller.signal.aborted) setData(sources);
      } catch (err) {
        if (controller.signal.aborted) return;
        setData(null);
        if (err instanceof ApiError && err.code === "NO_DATA") {
          setError("No cached weather yet. Open the forecast first, then return here.");
        } else {
          setError(err instanceof Error ? err.message : "Failed to load source data.");
        }
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }

    void load();
    return () => controller.abort();
  }, [activeLocationKey, reloadToken]);

  // Ignore a payload from the previous location while the new request is in
  // flight, without clearing state synchronously inside the effect.
  const currentData = data?.locationKey === activeLocationKey ? data : null;

  if (!activeLocationKey) {
    return (
      <div className="view" id="viewSource">
        <div className="page-head">
          <h1>Source data</h1>
          <div className="sub">telemetry &amp; providers</div>
        </div>
        <div className="empty-state">
          <p>Add a location to inspect provider telemetry.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="view" id="viewSource">
      <div className="page-head">
        <h1>Source data</h1>
        <div className="sub">
          {activeLocationKey} · {loading ? "loading" : error ? "unavailable" : "live"}
        </div>
      </div>

      {loading && !currentData ? (
        <div className="empty-state"><p>Loading telemetry…</p></div>
      ) : error ? (
        <div className="empty-state">
          <p>{error}</p>
          <button
            onClick={reload}
            style={{
              marginTop: 12,
              border: "1px solid var(--line-dark)",
              borderRadius: 999,
              padding: "8px 18px",
              background: "var(--paper-2)",
              cursor: "pointer",
              font: "inherit",
            }}
          >
            Retry
          </button>
        </div>
      ) : currentData ? (
        <>
          <div className="resolved-card">
            <span className="resolved-badge">Resolved value · what the app shows</span>
            <div className="resolved-grid">
              <div>
                <div className="l">Temp</div>
                <div className="v">
                  {tempUnit === "F"
                    ? `${Math.round((currentData.mergedValues.temperatureC * 9) / 5 + 32)}°F`
                    : `${currentData.mergedValues.temperatureC}°C`}
                </div>
              </div>
              <div>
                <div className="l">Condition</div>
                <div className="v">{currentData.mergedValues.condition.label}</div>
              </div>
              <div>
                <div className="l">Wind</div>
                <div className="v">
                  {currentData.mergedValues.wind.directionLabel}{" "}
                  {formatWind(currentData.mergedValues.wind.speedKmh, windUnit)}
                </div>
              </div>
              <div>
                <div className="l">Humidity</div>
                <div className="v">{currentData.mergedValues.humidity}%</div>
              </div>
            </div>
            <div className="resolved-note">
              merged {formatRelativeTime(currentData.fetchedAt)} · next refresh{" "}
              {formatCountdown(currentData.nextRefreshAt)}
            </div>
            <div className="merge-grid">
              {Object.entries(currentData.mergeStrategies).map(([field, strategy]) => (
                <span className="merge-chip" key={field}>
                  {field}
                  <strong>{strategy}</strong>
                </span>
              ))}
            </div>
          </div>

          <div className="nerd-section-label">Providers</div>
          <div className="provider-grid">
            {currentData.providers.map((provider) => (
              <div className="provider-card" key={provider.name}>
                <div className="provider-top">
                  <span className={`status-dot ${provider.success ? "ok" : "degraded"}`} />
                  <span className="p-name">{PROVIDER_LABELS[provider.name] ?? provider.name}</span>
                  {provider.latencyMs !== null && (
                    <span className="p-latency">{provider.latencyMs}ms</span>
                  )}
                </div>

                {provider.success && provider.rawValues ? (
                  <div className="provider-stats">
                    <div>
                      <span className="l">Temp</span>
                      <span className="v">
                        {tempUnit === "F"
                          ? `${Math.round((provider.rawValues.temperatureC * 9) / 5 + 32)}°F`
                          : `${provider.rawValues.temperatureC}°C`}
                      </span>
                    </div>
                    <div>
                      <span className="l">Humidity</span>
                      <span className="v">{provider.rawValues.humidity}%</span>
                    </div>
                    <div>
                      <span className="l">Pressure</span>
                      <span className="v">{provider.rawValues.pressureHpa} hPa</span>
                    </div>
                    <div>
                      <span className="l">Wind</span>
                      <span className="v">
                        {formatWind(provider.rawValues.windSpeedKmh, windUnit)}
                      </span>
                    </div>
                    <div>
                      <span className="l">UV</span>
                      <span className="v">{provider.rawValues.uvIndex ?? "—"}</span>
                    </div>
                  </div>
                ) : (
                  <div className="provider-stats">
                    <div>
                      <span className="l">Error</span>
                      <span className="v" style={{ color: "var(--rust)", fontWeight: 500 }}>
                        {provider.errorMessage ?? "request failed"}
                      </span>
                    </div>
                  </div>
                )}
                <div className="provider-updated">
                  {provider.success ? "reported successfully" : "degraded"}
                </div>
              </div>
            ))}
          </div>

          <div className="nerd-section-label">Raw payload</div>
          <div className="code-block">{JSON.stringify(currentData, null, 2)}</div>
        </>
      ) : (
        <div className="empty-state"><p>No telemetry available.</p></div>
      )}
    </div>
  );
}

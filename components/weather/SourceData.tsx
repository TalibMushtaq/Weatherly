"use client";

/**
 * components/weather/SourceData.tsx  — Task 12.1
 *
 * Nerd view observability screen.
 * Wires to /api/weather/{locationKey}/sources.
 * Shows resolved merged values, individual provider responses/latencies/status,
 * and highlights raw normalized JSON with CSS theme keyword styling.
 */

import React, { useState, useEffect } from "react";
import type { ProviderSourceData } from "@/lib/weather/service";
import type { TempUnit, WindUnit } from "@/lib/weather/units";
import { formatWind } from "@/lib/weather/units";

function BackIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round">
      <path d="M19 12H5M12 19l-7-7 7-7" />
    </svg>
  );
}

function formatRelativeTime(isoStr: string): string {
  try {
    const diffMs = Date.now() - new Date(isoStr).getTime();
    const diffSec = Math.max(0, Math.floor(diffMs / 1000));
    if (diffSec < 60) return `${diffSec}s ago`;
    const diffMin = Math.floor(diffSec / 60);
    if (diffMin < 60) return `${diffMin}m ago`;
    const diffHr = Math.floor(diffMin / 60);
    return `${diffHr}h ago`;
  } catch {
    return "just now";
  }
}

export interface SourceDataProps {
  locationKey: string;
  onBack: () => void;
  tempUnit: TempUnit;
  windUnit: WindUnit;
}

export function SourceData({ locationKey, onBack, tempUnit, windUnit }: SourceDataProps) {
  const [data, setData] = useState<ProviderSourceData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setError(null);
      try {
        const res = await fetch(`/api/weather/${locationKey}/sources`);
        if (!res.ok) {
          throw new Error(`HTTP ${res.status}`);
        }
        const json = await res.json() as ProviderSourceData;
        if (active) {
          setData(json);
        }
      } catch (err) {
        if (active) {
          setError(err instanceof Error ? err.message : "Failed to load source data");
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, [locationKey]);

  // Syntax highlighting for JSON
  const highlightedJson = React.useMemo(() => {
    if (!data) return "";
    try {
      const json = JSON.stringify(data, null, 2);
      return json
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"(\w+)":/g, '<span class="nerd-k">"$1"</span>:')
        .replace(/: "(.*?)"/g, ': <span class="nerd-s">"$1"</span>')
        .replace(/: (true|false)/g, ': <span class="nerd-b">$1</span>')
        .replace(/: (-?\d+(?:\.\d+)?)/g, ': <span class="nerd-n">$1</span>');
    } catch {
      return "";
    }
  }, [data]);

  const providersCount = data?.providers.length ?? 0;
  const successfulProviders = data?.providers.filter(p => p.success).length ?? 0;

  return (
    <div className="nerd-screen">
      <div className="nerd-header">
        <button className="nerd-back-btn" onClick={onBack} aria-label="Back to forecast">
          <BackIcon />
        </button>
        <div className="nerd-heading">
          <div className="nerd-eyebrow">
            {providersCount > 0
              ? `${successfulProviders} / ${providersCount} providers succeeded`
              : "loading providers..."}
          </div>
          <h1 className="nerd-title">Source Data</h1>
        </div>
      </div>

      <div className="nerd-body">
        {loading ? (
          <div className="nerd-loading">Loading telemetry details...</div>
        ) : error ? (
          <div className="nerd-error">Error: {error}</div>
        ) : !data ? (
          <div className="nerd-empty">No telemetry data available.</div>
        ) : (
          <>
            {/* Resolved Value */}
            <div className="nerd-section-label">Resolved value</div>
            <div className="nerd-resolved-card">
              <div className="nerd-rc-top">
                <span className="nerd-resolved-badge">what the app shows</span>
              </div>
              <div className="nerd-resolved-grid">
                <div>
                  <div className="nerd-l">Temp</div>
                  <div className="nerd-v">
                    {tempUnit === "F"
                      ? `${Math.round((data.mergedValues.temperatureC * 9) / 5 + 32)}°F`
                      : `${data.mergedValues.temperatureC}°C`}
                  </div>
                </div>
                <div>
                  <div className="nerd-l">Condition</div>
                  <div className="nerd-v">{data.mergedValues.condition.label}</div>
                </div>
                <div>
                  <div className="nerd-l">Wind</div>
                  <div className="nerd-v">
                    {formatWind(data.mergedValues.wind.speedKmh, windUnit)}
                  </div>
                </div>
                <div>
                  <div className="nerd-l">Humidity</div>
                  <div className="nerd-v">{data.mergedValues.humidity}%</div>
                </div>
              </div>
              <div className="nerd-resolved-note">
                merge strategy: median(temp), majority-vote(condition) · resolved{" "}
                {formatRelativeTime(data.fetchedAt)}
              </div>
            </div>

            {/* Providers */}
            <div className="nerd-section-label">Providers</div>
            <div className="nerd-provider-list">
              {data.providers.map((p) => (
                <div key={p.name} className="nerd-provider-card">
                  <div className="nerd-provider-top">
                    <span className={`nerd-status-dot ${p.success ? "nerd-status-dot--ok" : "nerd-status-dot--degraded"}`} />
                    <span className="nerd-p-name">{p.name}</span>
                    {p.latencyMs !== null && (
                      <span className="nerd-p-latency">{p.latencyMs}ms</span>
                    )}
                  </div>
                  {p.success && p.rawValues ? (
                    <div className="nerd-provider-stats">
                      <div>
                        <div className="nerd-l">Temp</div>
                        <div className="nerd-v">
                          {tempUnit === "F"
                            ? `${Math.round((p.rawValues.temperatureC * 9) / 5 + 32)}°F`
                            : `${p.rawValues.temperatureC}°C`}
                        </div>
                      </div>
                      <div>
                        <div className="nerd-l">Condition</div>
                        <div className="nerd-v" style={{ textTransform: "capitalize" }}>
                          {p.name.includes("Meteo") ? "WMO Code" : "canonical"}
                        </div>
                      </div>
                      <div>
                        <div className="nerd-l">Wind</div>
                        <div className="nerd-v">
                          {formatWind(p.rawValues.windSpeedKmh, windUnit)}
                        </div>
                      </div>
                      <div>
                        <div className="nerd-l">Humidity</div>
                        <div className="nerd-v">{p.rawValues.humidity}%</div>
                      </div>
                    </div>
                  ) : (
                    <div className="nerd-provider-error">
                      {p.errorMessage ?? "Provider call failed (timeout or bad response)"}
                    </div>
                  )}
                </div>
              ))}
            </div>

            {/* Normalized Payload JSON */}
            <div className="nerd-section-label">Normalized payload</div>
            <pre
              className="nerd-code-block"
              dangerouslySetInnerHTML={{ __html: highlightedJson }}
            />
          </>
        )}
      </div>

      <style>{`
        .nerd-screen {
          background: var(--paper);
          color: var(--ink);
          min-height: 100%;
          display: flex;
          flex-direction: column;
        }
        .nerd-header {
          display: flex;
          align-items: center;
          gap: 14px;
          padding: 22px 22px 16px;
        }
        .nerd-back-btn {
          background: none;
          border: 1px solid var(--line-dark);
          border-radius: 999px;
          width: 34px; height: 34px;
          display: flex; align-items: center; justify-content: center;
          cursor: pointer;
          color: inherit;
          flex-shrink: 0;
        }
        .nerd-heading {
          flex: 1;
        }
        .nerd-eyebrow {
          font-family: 'IBM Plex Mono', monospace;
          font-size: 11px;
          letter-spacing: 0.16em;
          text-transform: uppercase;
          opacity: 0.55;
          margin-bottom: 2px;
        }
        .nerd-title {
          font-family: 'Space Grotesk', sans-serif;
          font-weight: 700;
          font-size: 22px;
        }
        .nerd-body {
          padding: 0 22px 22px;
          flex: 1;
        }
        .nerd-loading, .nerd-error, .nerd-empty {
          font-family: 'IBM Plex Mono', monospace;
          font-size: 12px;
          color: var(--ink-soft);
          padding: 40px 0;
          text-align: center;
        }
        .nerd-section-label {
          font-family: 'IBM Plex Mono', monospace;
          font-size: 10.5px;
          letter-spacing: 0.1em;
          text-transform: uppercase;
          color: var(--ink-soft);
          margin: 22px 0 10px;
        }
        .nerd-resolved-card {
          background: var(--paper-2);
          border: 1px solid var(--line-dark);
          border-radius: 14px;
          padding: 18px;
          margin-bottom: 22px;
        }
        .nerd-rc-top {
          display: flex;
          justify-content: space-between;
          align-items: center;
          margin-bottom: 12px;
        }
        .nerd-resolved-badge {
          font-family: 'IBM Plex Mono', monospace;
          font-size: 10px;
          letter-spacing: 0.06em;
          background: var(--ink);
          color: var(--paper);
          padding: 4px 9px;
          border-radius: 999px;
        }
        .nerd-resolved-grid {
          display: grid;
          grid-template-columns: repeat(4, 1fr);
          gap: 10px;
        }
        .nerd-l {
          font-family: 'IBM Plex Mono', monospace;
          font-size: 9.5px;
          text-transform: uppercase;
          letter-spacing: 0.06em;
          color: var(--ink-soft);
          margin-bottom: 4px;
        }
        .nerd-v {
          font-family: 'Space Grotesk', sans-serif;
          font-weight: 700;
          font-size: 16px;
        }
        .nerd-resolved-note {
          font-family: 'IBM Plex Mono', monospace;
          font-size: 10.5px;
          color: var(--ink-soft);
          margin-top: 12px;
          line-height: 1.5;
        }
        .nerd-provider-list {
          display: flex;
          flex-direction: column;
          gap: 10px;
        }
        .nerd-provider-card {
          border: 1px solid var(--line-dark);
          border-radius: 12px;
          padding: 14px 16px;
        }
        .nerd-provider-top {
          display: flex;
          align-items: center;
          gap: 9px;
          margin-bottom: 10px;
        }
        .nerd-status-dot {
          width: 7px; height: 7px;
          border-radius: 50%;
          flex-shrink: 0;
        }
        .nerd-status-dot--ok { background: var(--status-ok, #4b7a5a); }
        .nerd-status-dot--degraded { background: var(--status-degraded, var(--rust)); }
        .nerd-p-name {
          font-family: 'Space Grotesk', sans-serif;
          font-weight: 700;
          font-size: 14px;
          flex: 1;
        }
        .nerd-p-latency {
          font-family: 'IBM Plex Mono', monospace;
          font-size: 10px;
          color: var(--ink-soft);
        }
        .nerd-provider-stats {
          display: grid;
          grid-template-columns: repeat(4, 1fr);
          gap: 8px;
        }
        .nerd-provider-error {
          font-family: 'IBM Plex Mono', monospace;
          font-size: 11px;
          color: var(--rust);
          opacity: 0.85;
          line-height: 1.4;
        }
        .nerd-code-block {
          background: var(--ink);
          color: var(--paper);
          border-radius: 12px;
          padding: 16px;
          font-family: 'IBM Plex Mono', monospace;
          font-size: 11.5px;
          line-height: 1.6;
          overflow-x: auto;
          white-space: pre-wrap;
          word-break: break-all;
          margin-bottom: 8px;
        }
        .nerd-code-block .nerd-k { color: var(--code-keyword, #9DC7DA); }
        .nerd-code-block .nerd-s { color: var(--code-string, #E3B98B); }
        .nerd-code-block .nerd-n { color: var(--code-number, #D8573B); }
        .nerd-code-block .nerd-b { color: #A5CAD3; }
      `}</style>
    </div>
  );
}

"use client";

/**
 * components/weather/Settings.tsx
 *
 * Preferences screen matching the Settings layout from weather-app.html.
 */

import React from "react";
import type { TempUnit, WindUnit } from "@/lib/weather/units";

function BackIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round">
      <path d="M19 12H5M12 19l-7-7 7-7" />
    </svg>
  );
}

export interface SettingsProps {
  onBack: () => void;
  tempUnit: TempUnit;
  windUnit: WindUnit;
  onTempUnitChange: (unit: TempUnit) => void;
  onWindUnitChange: (unit: WindUnit) => void;
}

export function Settings({
  onBack,
  tempUnit,
  windUnit,
  onTempUnitChange,
  onWindUnitChange,
}: SettingsProps) {
  const [dailyForecast, setDailyForecast] = React.useState(true);
  const [severeAlerts, setSevereAlerts] = React.useState(true);
  const [rainReminders, setRainReminders] = React.useState(false);
  const [matchCard, setMatchCard] = React.useState(true);

  return (
    <div className="settings-screen">
      <div className="settings-header">
        <button className="settings-back-btn" onClick={onBack} aria-label="Back to forecast">
          <BackIcon />
        </button>
        <div className="settings-heading">
          <div className="settings-eyebrow">Preferences</div>
          <h1 className="settings-title">Settings</h1>
        </div>
      </div>

      <div className="settings-body">
        {/* Units */}
        <div className="settings-section-label">Units</div>
        <div className="settings-group">
          <div className="settings-row">
            <div className="settings-row-label">
              <div className="settings-row-title">Temperature</div>
              <div className="settings-row-desc">Used across forecast &amp; alerts</div>
            </div>
            <div className="settings-segmented">
              <button
                className={tempUnit === "C" ? "settings-segmented__btn settings-segmented__btn--active" : "settings-segmented__btn"}
                onClick={() => onTempUnitChange("C")}
              >
                °C
              </button>
              <button
                className={tempUnit === "F" ? "settings-segmented__btn settings-segmented__btn--active" : "settings-segmented__btn"}
                onClick={() => onTempUnitChange("F")}
              >
                °F
              </button>
            </div>
          </div>

          <div className="settings-row">
            <div className="settings-row-label">
              <div className="settings-row-title">Wind speed</div>
              <div className="settings-row-desc">Shown in conditions strip</div>
            </div>
            <div className="settings-segmented">
              <button
                className={windUnit === "kmh" ? "settings-segmented__btn settings-segmented__btn--active" : "settings-segmented__btn"}
                onClick={() => onWindUnitChange("kmh")}
              >
                km/h
              </button>
              <button
                className={windUnit === "mph" ? "settings-segmented__btn settings-segmented__btn--active" : "settings-segmented__btn"}
                onClick={() => onWindUnitChange("mph")}
              >
                mph
              </button>
            </div>
          </div>
        </div>

        {/* Notifications */}
        <div className="settings-section-label">Notifications</div>
        <div className="settings-group">
          <div className="settings-row">
            <div className="settings-row-label">
              <div className="settings-row-title">Daily forecast</div>
              <div className="settings-row-desc">A morning summary at 7:00 AM</div>
            </div>
            <button
              className={`settings-toggle${dailyForecast ? " settings-toggle--on" : ""}`}
              onClick={() => setDailyForecast(!dailyForecast)}
              aria-label="Toggle daily forecast notifications"
            >
              <span className="settings-toggle-knob" />
            </button>
          </div>

          <div className="settings-row">
            <div className="settings-row-label">
              <div className="settings-row-title">Severe weather alerts</div>
              <div className="settings-row-desc">Storms, snow &amp; wind warnings</div>
            </div>
            <button
              className={`settings-toggle${severeAlerts ? " settings-toggle--on" : ""}`}
              onClick={() => setSevereAlerts(!severeAlerts)}
              aria-label="Toggle severe weather alerts"
            >
              <span className="settings-toggle-knob" />
            </button>
          </div>

          <div className="settings-row">
            <div className="settings-row-label">
              <div className="settings-row-title">Rain reminders</div>
              <div className="settings-row-desc">Notify before precipitation starts</div>
            </div>
            <button
              className={`settings-toggle${rainReminders ? " settings-toggle--on" : ""}`}
              onClick={() => setRainReminders(!rainReminders)}
              aria-label="Toggle rain reminders"
            >
              <span className="settings-toggle-knob" />
            </button>
          </div>
        </div>

        {/* Display */}
        <div className="settings-section-label">Display</div>
        <div className="settings-group">
          <div className="settings-row">
            <div className="settings-row-label">
              <div className="settings-row-title">Match card to weather</div>
              <div className="settings-row-desc">Forecast colours shift with conditions</div>
            </div>
            <button
              className={`settings-toggle${matchCard ? " settings-toggle--on" : ""}`}
              onClick={() => setMatchCard(!matchCard)}
              aria-label="Toggle matching card to weather"
            >
              <span className="settings-toggle-knob" />
            </button>
          </div>
        </div>

        {/* About */}
        <div className="settings-section-label">About</div>
        <div className="settings-group">
          <div className="settings-about-row">
            <span>Version</span>
            <span>1.0.0</span>
          </div>
          <div className="settings-about-row">
            <span>Data sources</span>
            <span>Mūsim Aggregate</span>
          </div>
        </div>
      </div>

      <style>{`
        .settings-screen {
          background: var(--paper);
          color: var(--ink);
          min-height: 100%;
          display: flex;
          flex-direction: column;
        }
        .settings-header {
          display: flex;
          align-items: center;
          gap: 14px;
          padding: 22px 22px 16px;
        }
        .settings-back-btn {
          background: none;
          border: 1px solid var(--line-dark);
          border-radius: 999px;
          width: 34px; height: 34px;
          display: flex; align-items: center; justify-content: center;
          cursor: pointer;
          color: inherit;
          flex-shrink: 0;
        }
        .settings-heading {
          flex: 1;
        }
        .settings-eyebrow {
          font-family: 'IBM Plex Mono', monospace;
          font-size: 11px;
          letter-spacing: 0.16em;
          text-transform: uppercase;
          opacity: 0.55;
          margin-bottom: 2px;
        }
        .settings-title {
          font-family: 'Space Grotesk', sans-serif;
          font-weight: 700;
          font-size: 22px;
        }
        .settings-body {
          padding: 0 22px 22px;
          flex: 1;
        }
        .settings-section-label {
          font-family: 'IBM Plex Mono', monospace;
          font-size: 10.5px;
          letter-spacing: 0.1em;
          text-transform: uppercase;
          color: var(--ink-soft);
          margin: 22px 0 10px;
        }
        .settings-row {
          display: flex;
          align-items: center;
          justify-content: space-between;
          padding: 14px 2px;
          border-top: 1px solid var(--line-dark);
        }
        .settings-group .settings-row:last-child {
          border-bottom: 1px solid var(--line-dark);
        }
        .settings-row-title {
          font-family: 'Space Grotesk', sans-serif;
          font-weight: 700;
          font-size: 14.5px;
        }
        .settings-row-desc {
          font-family: 'Inter', sans-serif;
          font-size: 12px;
          color: var(--ink-soft);
          margin-top: 2px;
        }
        .settings-segmented {
          display: flex;
          border: 1px solid var(--line-dark);
          border-radius: 999px;
          overflow: hidden;
          flex-shrink: 0;
        }
        .settings-segmented__btn {
          background: none;
          border: none;
          cursor: pointer;
          font-family: 'IBM Plex Mono', monospace;
          font-size: 12px;
          padding: 7px 14px;
          color: var(--ink);
          opacity: 0.55;
          transition: opacity 0.15s;
        }
        .settings-segmented__btn--active {
          background: var(--ink);
          color: var(--paper);
          opacity: 1;
        }
        .settings-toggle {
          width: 42px; height: 24px;
          border-radius: 999px;
          background: var(--line-dark);
          position: relative;
          cursor: pointer;
          flex-shrink: 0;
          border: none;
          transition: background 0.2s;
        }
        .settings-toggle-knob {
          width: 18px; height: 18px;
          border-radius: 50%;
          background: var(--paper);
          position: absolute;
          top: 3px; left: 3px;
          transition: left 0.2s ease;
          box-shadow: 0 1px 2px rgba(0,0,0,0.25);
        }
        .settings-toggle--on { background: var(--rust); }
        .settings-toggle--on .settings-toggle-knob { left: 21px; }
        .settings-about-row {
          display: flex;
          justify-content: space-between;
          padding: 12px 2px;
          border-top: 1px solid var(--line-dark);
          font-family: 'IBM Plex Mono', monospace;
          font-size: 12px;
          color: var(--ink-soft);
        }
        .settings-group .settings-about-row:last-child {
          border-bottom: 1px solid var(--line-dark);
        }
      `}</style>
    </div>
  );
}

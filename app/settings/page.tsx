"use client";

import React from "react";
import { useAppState } from "@/components/AppState";

export default function SettingsPage() {
  const {
    tempUnit,
    setTempUnit,
    windUnit,
    setWindUnit,
    timeFormat,
    setTimeFormat,
    defaultHeroDay,
    setDefaultHeroDay,
    notificationsEnabled,
    setNotificationsEnabled,
    hapticsEnabled,
    setHapticsEnabled,
  } = useAppState();

  return (
    <div className="view" id="viewSettings">
      <div className="page-head">
        <h1>Settings</h1>
        <div className="sub">Preferences &amp; defaults</div>
      </div>

      <div className="settings-grid">
        <div className="set-panel">
          <div className="section-label">Units &amp; Format</div>

          <div className="set-row">
            <div>
              <div className="t">Temperature</div>
              <div className="d">Scale for temperature readings</div>
            </div>
            <div className="segmented">
              <button className={tempUnit === "C" ? "active" : ""} onClick={() => setTempUnit("C")}>Celsius</button>
              <button className={tempUnit === "F" ? "active" : ""} onClick={() => setTempUnit("F")}>Fahrenheit</button>
            </div>
          </div>

          <div className="set-row">
            <div>
              <div className="t">Wind speed</div>
              <div className="d">Unit for wind measurements</div>
            </div>
            <div className="segmented">
              <button className={windUnit === "kmh" ? "active" : ""} onClick={() => setWindUnit("kmh")}>km/h</button>
              <button className={windUnit === "mph" ? "active" : ""} onClick={() => setWindUnit("mph")}>mph</button>
            </div>
          </div>

          <div className="set-row">
            <div>
              <div className="t">Time format</div>
              <div className="d">12-hour or 24-hour clock</div>
            </div>
            <div className="segmented">
              <button className={timeFormat === "12h" ? "active" : ""} onClick={() => setTimeFormat("12h")}>12h</button>
              <button className={timeFormat === "24h" ? "active" : ""} onClick={() => setTimeFormat("24h")}>24h</button>
            </div>
          </div>
        </div>

        <div className="set-panel">
          <div className="section-label">Experience</div>

          <div className="set-row">
            <div>
              <div className="t">Default hero day</div>
              <div className="d">Which day the forecast card opens on</div>
            </div>
            <div className="segmented">
              <button className={defaultHeroDay === "today" ? "active" : ""} onClick={() => setDefaultHeroDay("today")}>Today</button>
              <button className={defaultHeroDay === "tomorrow" ? "active" : ""} onClick={() => setDefaultHeroDay("tomorrow")}>Tomorrow</button>
            </div>
          </div>

          <div className="set-row">
            <div>
              <div className="t">Severe alerts</div>
              <div className="d">Saved preference for future severe-weather notifications</div>
            </div>
            <button
              className={`toggle ${notificationsEnabled ? "on" : ""}`}
              onClick={() => setNotificationsEnabled(!notificationsEnabled)}
              aria-pressed={notificationsEnabled}
              aria-label="Severe alerts"
            >
              <div className="knob"></div>
            </button>
          </div>

          <div className="set-row">
            <div>
              <div className="t">Haptic feedback</div>
              <div className="d">Vibrate on supported devices when changing settings</div>
            </div>
            <button
              className={`toggle ${hapticsEnabled ? "on" : ""}`}
              onClick={() => setHapticsEnabled(!hapticsEnabled)}
              aria-pressed={hapticsEnabled}
              aria-label="Haptic feedback"
            >
              <div className="knob"></div>
            </button>
          </div>
        </div>

        <div className="set-panel" style={{ gridColumn: "1 / -1", maxWidth: "440px" }}>
          <div className="section-label">About Weatherly</div>
          <div className="about-row"><span>Version</span><span>0.1.0</span></div>
          <div className="about-row"><span>Environment</span><span>{process.env.NODE_ENV ?? "development"}</span></div>
          <div className="about-row"><span>Design</span><span>Tokyo studio</span></div>
        </div>
      </div>
    </div>
  );
}

"use client";

import React, { useState } from "react";
import { useAppState } from "@/components/AppState";

export default function SettingsPage() {
  const { tempUnit, setTempUnit, windUnit, setWindUnit } = useAppState();
  
  const [timeFormat, setTimeFormat] = useState<"12h" | "24h">("24h");
  const [defaultTab, setDefaultTab] = useState<"today" | "8days">("today");
  const [notifications, setNotifications] = useState(true);
  const [haptics, setHaptics] = useState(true);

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
              <div className="t">Default view</div>
              <div className="d">Startup screen for new sessions</div>
            </div>
            <div className="segmented">
              <button className={defaultTab === "today" ? "active" : ""} onClick={() => setDefaultTab("today")}>Today</button>
              <button className={defaultTab === "8days" ? "active" : ""} onClick={() => setDefaultTab("8days")}>8-day</button>
            </div>
          </div>
          
          <div className="set-row">
            <div>
              <div className="t">Severe alerts</div>
              <div className="d">Push notifications for extreme weather</div>
            </div>
            <button 
              className={`toggle ${notifications ? "on" : ""}`} 
              onClick={() => setNotifications(!notifications)}
            >
              <div className="knob"></div>
            </button>
          </div>
          
          <div className="set-row">
            <div>
              <div className="t">Haptic feedback</div>
              <div className="d">Vibrate on interactions</div>
            </div>
            <button 
              className={`toggle ${haptics ? "on" : ""}`} 
              onClick={() => setHaptics(!haptics)}
            >
              <div className="knob"></div>
            </button>
          </div>
        </div>

        <div className="set-panel" style={{ gridColumn: "1 / -1", maxWidth: "440px" }}>
          <div className="section-label">About Mūsim</div>
          <div className="about-row"><span>Version</span><span>2.4.0 (Build 8912)</span></div>
          <div className="about-row"><span>Environment</span><span>Production</span></div>
          <div className="about-row"><span>Design</span><span>Tokyo studio</span></div>
        </div>
      </div>
    </div>
  );
}

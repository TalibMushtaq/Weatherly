"use client";

import React from "react";

export default function AlertsPage() {
  return (
    <div className="view" id="viewAlerts">
      <div className="page-head">
        <h1>Alerts</h1>
        <div className="sub">0 active</div>
      </div>

      <div id="alertList">
        <div className="empty-state">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6"><path d="M12 2 1 21h22L12 2z"/><line x1="12" y1="9" x2="12" y2="14"/><circle cx="12" cy="17.5" r="0.5" fill="currentColor"/></svg>
          <p>No alert provider is configured for this deployment.</p>
        </div>
      </div>
    </div>
  );
}

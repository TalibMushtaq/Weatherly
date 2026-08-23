"use client";

import React from "react";
import { useAppState } from "@/components/AppState";

export default function AlertsPage() {
  const { alerts, handleDismissAlert } = useAppState();

  return (
    <div className="view" id="viewAlerts">
      <div className="page-head">
        <h1>Alerts</h1>
        <div className="sub">{alerts.length} active</div>
      </div>
      
      <div id="alertList">
        {alerts.length === 0 ? (
          <div className="empty-state">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6"><path d="M12 2 1 21h22L12 2z"/><line x1="12" y1="9" x2="12" y2="14"/><circle cx="12" cy="17.5" r="0.5" fill="currentColor"/></svg>
            <p>no active alerts for your current location</p>
          </div>
        ) : (
          alerts.map(a => (
            <div key={a.id} className={`alert-card ${a.severity}`}>
              <div className="alert-top">
                <span className={`severity ${a.severity}`}>{a.severity}</span>
                <button className="alert-dismiss" aria-label="Dismiss alert" onClick={() => handleDismissAlert(a.id)}>
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
                </button>
              </div>
              <h3>{a.title}</h3>
              <p>{a.body}</p>
              <time>{a.time}</time>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

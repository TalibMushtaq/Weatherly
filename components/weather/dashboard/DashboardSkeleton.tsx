"use client";

import React from "react";

/** Layout-matched loading state so the first paint does not jump. */
export function DashboardSkeleton() {
  return (
    <div className="dashboard-skeleton" aria-label="Loading weather" role="status">
      <div className="skeleton-topbar">
        <div className="skeleton skeleton-line skeleton-line--lg" />
        <div className="skeleton skeleton-pill" />
      </div>
      <div className="skeleton-hero-grid">
        <div className="skeleton skeleton-hero" />
        <div className="skeleton skeleton-stats" />
      </div>
      <div className="skeleton skeleton-trend" />
      <div className="skeleton-row">
        {Array.from({ length: 8 }).map((_, index) => (
          <div className="skeleton skeleton-day" key={index} />
        ))}
      </div>
    </div>
  );
}

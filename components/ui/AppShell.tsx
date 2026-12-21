"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { BottomNavigation } from "./BottomNavigation";
import { IS_BETA } from "@/lib/beta";

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();

  const isForecast = pathname === "/" || pathname.startsWith("/day/");
  
  return (
    <div className="app">
      <aside className="sidebar">
        <div className="brand">
          <svg width="20" height="20" viewBox="0 0 160 160" aria-hidden="true">
            <circle cx="90" cy="55" r="26" fill="var(--rust)"/>
            <path d="M10,138 L48,50 L90,100 L132,50 L150,138 Z" fill="var(--rust)"/>
          </svg>
          Weatherly
          {IS_BETA && <span className="beta-badge">Beta</span>}
        </div>

        <div className="nav-group">
          <div className="nav-label">Menu</div>
          <Link href="/" className={`nav-item ${isForecast ? "active" : ""}`}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M18 10h-1.26A8 8 0 1 0 9 20h9a5 5 0 0 0 0-10z"/></svg>
            Forecast
          </Link>
          <Link href="/locations" className={`nav-item ${pathname === "/locations" ? "active" : ""}`}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0z"/><circle cx="12" cy="10" r="3"/></svg>
            Locations
          </Link>
          <Link href="/alerts" className={`nav-item ${pathname === "/alerts" ? "active" : ""}`}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 2 1 21h22L12 2z"/><line x1="12" y1="9" x2="12" y2="14"/><circle cx="12" cy="17.5" r="0.5" fill="currentColor"/></svg>
            Alerts
          </Link>
          <Link href="/nerd" className={`nav-item ${pathname === "/nerd" ? "active" : ""}`}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><ellipse cx="12" cy="5" rx="8" ry="3"/><path d="M4 5v14c0 1.7 3.6 3 8 3s8-1.3 8-3V5"/><path d="M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3"/></svg>
            Source Data
          </Link>
          <Link href="/settings" className={`nav-item ${pathname === "/settings" ? "active" : ""}`}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .34 1.87l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.7 1.7 0 0 0-1.87-.34 1.7 1.7 0 0 0-1 1.55V21a2 2 0 0 1-4 0v-.09A1.7 1.7 0 0 0 9 19.4a1.7 1.7 0 0 0-1.87.34l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.7 1.7 0 0 0 4.6 15a1.7 1.7 0 0 0-1.55-1H3a2 2 0 0 1 0-4h.09A1.7 1.7 0 0 0 4.6 9a1.7 1.7 0 0 0-.34-1.87l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.7 1.7 0 0 0 9 4.6a1.7 1.7 0 0 0 1-1.55V3a2 2 0 0 1 4 0v.09a1.7 1.7 0 0 0 1 1.55 1.7 1.7 0 0 0 1.87-.34l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.7 1.7 0 0 0 19.4 9a1.7 1.7 0 0 0 1.55 1H21a2 2 0 0 1 0 4h-.09a1.7 1.7 0 0 0-1.51 1z"/></svg>
            Settings
          </Link>
        </div>

        <div className="sidebar-foot">v0.1.0 · 3 sources</div>
      </aside>

      <main className="main">
        {children}
      </main>

      {/* Fixed mobile-only bar; the sidebar above is desktop navigation */}
      <BottomNavigation />
    </div>
  );
}

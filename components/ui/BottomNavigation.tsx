"use client";

/**
 * components/ui/BottomNavigation.tsx
 *
 * Fixed bottom navigation bar for mobile viewports (<768px). Rendered on every
 * page via AppShell; hidden on desktop where the sidebar remains the primary
 * navigation. Menu item intentionally omitted — no menu route exists.
 */

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";

interface NavEntry {
  href: string;
  label: string;
  isActive: (pathname: string) => boolean;
  icon: React.ReactNode;
}

const CloudIcon = (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M18 10h-1.26A8 8 0 1 0 9 20h9a5 5 0 0 0 0-10z"/></svg>
);
const PinIcon = (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0z"/><circle cx="12" cy="10" r="3"/></svg>
);
const AlertIcon = (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 2 1 21h22L12 2z"/><line x1="12" y1="9" x2="12" y2="14"/><circle cx="12" cy="17.5" r="0.5" fill="currentColor"/></svg>
);
const DbIcon = (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><ellipse cx="12" cy="5" rx="8" ry="3"/><path d="M4 5v14c0 1.7 3.6 3 8 3s8-1.3 8-3V5"/><path d="M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3"/></svg>
);
const GearIcon = (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .34 1.87l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.7 1.7 0 0 0-1.87-.34 1.7 1.7 0 0 0-1 1.55V21a2 2 0 0 1-4 0v-.09A1.7 1.7 0 0 0 9 19.4a1.7 1.7 0 0 0-1.87.34l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.7 1.7 0 0 0 4.6 15a1.7 1.7 0 0 0-1.55-1H3a2 2 0 0 1 0-4h.09A1.7 1.7 0 0 0 4.6 9a1.7 1.7 0 0 0-.34-1.87l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.7 1.7 0 0 0 9 4.6a1.7 1.7 0 0 0 1-1.55V3a2 2 0 0 1 4 0v.09a1.7 1.7 0 0 0 1 1.55 1.7 1.7 0 0 0 1.87-.34l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.7 1.7 0 0 0 19.4 9a1.7 1.7 0 0 0 1.55 1H21a2 2 0 0 1 0 4h-.09a1.7 1.7 0 0 0-1.51 1z"/></svg>
);

// Day-detail routes belong to the Forecast section, mirroring AppShell's grouping
const NAV_ENTRIES: NavEntry[] = [
  { href: "/", label: "Forecast", isActive: (p) => p === "/" || p.startsWith("/day/"), icon: CloudIcon },
  { href: "/locations", label: "Locations", isActive: (p) => p === "/locations", icon: PinIcon },
  { href: "/alerts", label: "Alerts", isActive: (p) => p === "/alerts", icon: AlertIcon },
  { href: "/nerd", label: "Source Data", isActive: (p) => p === "/nerd", icon: DbIcon },
  { href: "/settings", label: "Settings", isActive: (p) => p === "/settings", icon: GearIcon },
];

export function BottomNavigation() {
  const pathname = usePathname();

  return (
    <nav className="bottom-nav" aria-label="Primary">
      {NAV_ENTRIES.map((entry) => (
        <Link
          key={entry.href}
          href={entry.href}
          className={`bottom-nav-item${entry.isActive(pathname) ? " active" : ""}`}
          aria-current={entry.isActive(pathname) ? "page" : undefined}
        >
          {entry.icon}
          <span>{entry.label}</span>
        </Link>
      ))}
    </nav>
  );
}

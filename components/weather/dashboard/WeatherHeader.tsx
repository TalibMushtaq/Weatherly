"use client";

/**
 * components/weather/dashboard/WeatherHeader.tsx
 *
 * Compact dashboard header: greeting with monospace date/location line on the
 * left, horizontal brand logo on the right. Purely presentational; all values
 * are preformatted by the page so this component stays dumb.
 */

import React from "react";
import Image from "next/image";
import { IS_BETA } from "@/lib/beta";

export interface WeatherHeaderProps {
  greeting: string;
  dateLine: string;
  locationLine: string;
}

export function WeatherHeader({ greeting, dateLine, locationLine }: WeatherHeaderProps) {
  return (
    <header className="topbar">
      {/* min-width:0 lets the text shrink instead of pushing the logo off-screen */}
      <div className="topbar-id">
        <div>
          <h1>{greeting}</h1>
          <div className="sub">{dateLine} · {locationLine}</div>
        </div>
      </div>
      {/* Horizontal wordmark replaces the old search field as the header's right anchor */}
      <div className="topbar-brand">
        <Image
          src="/musim-logo-horizontal.svg"
          alt="Weatherly"
          width={220}
          height={60}
          priority
          className="topbar-logo"
        />
        {IS_BETA && <span className="beta-badge beta-badge--light">Beta</span>}
      </div>
    </header>
  );
}

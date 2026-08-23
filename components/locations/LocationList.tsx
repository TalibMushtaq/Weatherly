"use client";

/**
 * components/locations/LocationList.tsx  — Task 11.6
 *
 * List of saved locations with active indicator and remove button.
 * Matches the .loc-list / .loc-row structure from weather-app.html.
 */

import React from "react";
import type { SavedLocation } from "@/lib/client/storage";
import { ConditionIcon, CONDITION_ICON_COLOR } from "@/lib/weather/icons";
import type { ConditionCode } from "@/lib/weather/icons";

function PinDot({ active }: { active: boolean }) {
  return (
    <span
      style={{
        width: 8,
        height: 8,
        borderRadius: "50%",
        background: "var(--rust)",
        flexShrink: 0,
        opacity: active ? 1 : 0,
        transition: "opacity 0.2s",
      }}
    />
  );
}

function RemoveButton({ onClick }: { onClick: (e: React.MouseEvent) => void }) {
  return (
    <button
      onClick={onClick}
      className="loc-list-item__remove"
      aria-label="Remove location"
    >
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
        <line x1="18" y1="6" x2="6" y2="18" />
        <line x1="6" y1="6" x2="18" y2="18" />
      </svg>
    </button>
  );
}

export interface LocationListProps {
  locations: SavedLocation[];
  activeKey: string | null;
  /** Weather temperatures keyed by locationKey, optional — shown if available */
  temperatures?: Record<string, number>;
  /** Condition codes keyed by locationKey, optional */
  conditions?: Record<string, string>;
  onSelect: (locationKey: string) => void;
  onRemove: (locationKey: string) => void;
}

export function LocationList({
  locations,
  activeKey,
  temperatures,
  conditions,
  onSelect,
  onRemove,
}: LocationListProps) {
  if (locations.length === 0) {
    return (
      <div className="loc-list-empty">
        <p>No saved locations yet. Search for a city to add one.</p>
        <style>{`
          .loc-list-empty {
            font-family: 'IBM Plex Mono', monospace;
            font-size: 12px;
            color: var(--ink-soft);
            padding: 20px 4px;
          }
        `}</style>
      </div>
    );
  }

  return (
    <div className="loc-list">
      {locations.map((loc) => {
        const isActive = loc.key === activeKey;
        const conditionCode = (conditions?.[loc.key] ?? "clear") as ConditionCode;
        const iconColor = CONDITION_ICON_COLOR[conditionCode] ?? "#C6432A";
        const temp = temperatures?.[loc.key];

        return (
          <div
            key={loc.key}
            role="button"
            tabIndex={0}
            className={`loc-list-item${isActive ? " loc-list-item--active" : ""}`}
            onClick={() => onSelect(loc.key)}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                onSelect(loc.key);
              }
            }}
            aria-current={isActive ? "true" : undefined}
          >
            <PinDot active={isActive} />
            <span className="loc-list-item__icon">
              <ConditionIcon code={conditionCode} color={iconColor} size={30} style={{ width: 30, height: 30, maxWidth: "none" }} />
            </span>
            <span className="loc-list-item__info">
              <div className="loc-list-item__name">{loc.name}</div>
              <div className="loc-list-item__country">{loc.country}</div>
            </span>
            {temp !== undefined && (
              <span className="loc-list-item__temp">{temp}°</span>
            )}
            <RemoveButton onClick={(e) => { e.stopPropagation(); onRemove(loc.key); }} />
          </div>
        );
      })}

      <style>{`
        .loc-list {
          display: flex;
          flex-direction: column;
        }
        .loc-list-item {
          display: flex;
          align-items: center;
          gap: 14px;
          padding: 13px 4px;
          border-top: 1px solid var(--line-dark);
          border-left: none; border-right: none; border-bottom: none;
          width: 100%;
          background: none;
          cursor: pointer;
          text-align: left;
          color: var(--ink);
          transition: opacity 0.15s;
        }
        .loc-list .loc-list-item:last-child {
          border-bottom: 1px solid var(--line-dark);
        }
        .loc-list-item:hover { opacity: 0.75; }
        .loc-list-item--active { color: var(--rust); }
        .loc-list-item__icon {
          width: 30px; height: 30px;
          flex-shrink: 0;
          display: flex; align-items: center; justify-content: center;
        }
        .loc-list-item__info { flex: 1; }
        .loc-list-item__name {
          font-family: 'Space Grotesk', sans-serif;
          font-weight: 700;
          font-size: 15px;
        }
        .loc-list-item__country {
          font-family: 'IBM Plex Mono', monospace;
          font-size: 10.5px;
          color: var(--ink-soft);
          margin-top: 2px;
        }
        .loc-list-item__temp {
          font-family: 'Space Grotesk', sans-serif;
          font-weight: 700;
          font-size: 18px;
          flex-shrink: 0;
        }
        .loc-list-item__remove {
          background: none;
          border: none;
          cursor: pointer;
          color: var(--ink-soft);
          padding: 4px;
          flex-shrink: 0;
          border-radius: 4px;
          transition: color 0.15s, opacity 0.15s;
          opacity: 0.5;
        }
        .loc-list-item__remove:hover {
          color: var(--rust);
          opacity: 1;
        }
      `}</style>
    </div>
  );
}

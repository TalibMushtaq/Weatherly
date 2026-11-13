/**
 * lib/client/storage.ts
 *
 * Client-only module — never import from server-side code (lib/db, lib/weather, etc.)
 * All reads are guarded for SSR safety.
 */

import type { TimeFormat } from "@/lib/weather/format";

export interface SavedLocation {
  key: string;
  name: string;
  country: string;
  countryCode: string;
}

export type HeroDay = "today" | "tomorrow";

export interface UserSettings {
  tempUnit: "C" | "F";
  windUnit: "kmh" | "mph";
  timeFormat: TimeFormat;
  defaultHeroDay: HeroDay;
  notificationsEnabled: boolean;
  hapticsEnabled: boolean;
}

const KEYS = {
  savedLocations: "musim:savedLocations",
  activeLocation: "musim:activeLocation",
  settings: "musim:settings",
  betaAcknowledged: "musim:betaAcknowledged",
} as const;

const DEFAULT_SETTINGS: UserSettings = {
  tempUnit: "C",
  windUnit: "kmh",
  timeFormat: "12h",
  defaultHeroDay: "today",
  notificationsEnabled: true,
  hapticsEnabled: true,
};

function isClient(): boolean {
  return typeof window !== "undefined";
}

function jsonGet<T>(key: string, fallback: T): T {
  if (!isClient()) return fallback;
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function jsonSet(key: string, value: unknown): void {
  if (!isClient()) return;
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // quota exceeded or private browsing — silently ignore
  }
}

// ── Saved locations ─────────────────────────────────────────────────────────

export function getSavedLocations(): SavedLocation[] {
  const value = jsonGet<unknown>(KEYS.savedLocations, []);
  // Guard against corrupted/legacy payloads before rendering them as cards.
  return Array.isArray(value)
    ? value.filter((loc): loc is SavedLocation =>
        Boolean(loc && typeof loc === "object" && "key" in loc && "name" in loc)
      )
    : [];
}

export function setSavedLocations(locs: SavedLocation[]): void {
  jsonSet(KEYS.savedLocations, locs);
}

export function addSavedLocation(loc: SavedLocation): void {
  const existing = getSavedLocations();
  if (existing.some((l) => l.key === loc.key)) return;
  setSavedLocations([...existing, loc]);
}

export function removeSavedLocation(key: string): void {
  setSavedLocations(getSavedLocations().filter((l) => l.key !== key));
}

// ── Active location ──────────────────────────────────────────────────────────

export function getActiveLocation(): string | null {
  if (!isClient()) return null;
  return localStorage.getItem(KEYS.activeLocation) || null;
}

export function setActiveLocation(key: string | null): void {
  if (!isClient()) return;
  try {
    if (key) localStorage.setItem(KEYS.activeLocation, key);
    else localStorage.removeItem(KEYS.activeLocation);
  } catch {
    // private browsing — silently ignore
  }
}

// ── Settings ─────────────────────────────────────────────────────────────────

export function getSettings(): UserSettings {
  const stored = jsonGet<Partial<UserSettings>>(KEYS.settings, {});
  const merged = { ...DEFAULT_SETTINGS, ...stored };

  // Validate enum-like fields so a corrupted payload cannot leave the UI with
  // no active segmented-control option.
  return {
    tempUnit: merged.tempUnit === "F" ? "F" : "C",
    windUnit: merged.windUnit === "mph" ? "mph" : "kmh",
    timeFormat: merged.timeFormat === "24h" ? "24h" : "12h",
    defaultHeroDay: merged.defaultHeroDay === "tomorrow" ? "tomorrow" : "today",
    notificationsEnabled: merged.notificationsEnabled !== false,
    hapticsEnabled: merged.hapticsEnabled !== false,
  };
}

export function setSettings(settings: UserSettings): void {
  jsonSet(KEYS.settings, settings);
}

// ── Beta notice ─────────────────────────────────────────────────────────────

export function hasAcknowledgedBeta(): boolean {
  if (!isClient()) return false;
  try {
    return localStorage.getItem(KEYS.betaAcknowledged) === "1";
  } catch {
    return false;
  }
}

export function acknowledgeBeta(): void {
  if (!isClient()) return;
  try {
    localStorage.setItem(KEYS.betaAcknowledged, "1");
  } catch {
    // private browsing — the notice will reappear, which is acceptable
  }
}

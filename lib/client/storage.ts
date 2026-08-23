/**
 * lib/client/storage.ts
 *
 * Client-only module — never import from server-side code (lib/db, lib/weather, etc.)
 * All reads are guarded for SSR safety.
 */

export interface SavedLocation {
  key: string;
  name: string;
  country: string;
  countryCode: string;
}

export interface UserSettings {
  tempUnit: "C" | "F";
  windUnit: "kmh" | "mph";
}

const KEYS = {
  savedLocations: "musim:savedLocations",
  activeLocation: "musim:activeLocation",
  settings: "musim:settings",
} as const;

const DEFAULT_SETTINGS: UserSettings = { tempUnit: "C", windUnit: "kmh" };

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
  return jsonGet<SavedLocation[]>(KEYS.savedLocations, []);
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
  return localStorage.getItem(KEYS.activeLocation);
}

export function setActiveLocation(key: string): void {
  if (!isClient()) return;
  localStorage.setItem(KEYS.activeLocation, key);
}

// ── Settings ─────────────────────────────────────────────────────────────────

export function getSettings(): UserSettings {
  return jsonGet<UserSettings>(KEYS.settings, DEFAULT_SETTINGS);
}

export function setSettings(settings: UserSettings): void {
  jsonSet(KEYS.settings, settings);
}

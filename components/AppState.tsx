"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import {
  getSavedLocations,
  setSavedLocations as setSavedLocsDb,
  getActiveLocation,
  setActiveLocation as setActiveLocDb,
  getSettings,
  setSettings as setSettingsDb,
  type HeroDay,
  type SavedLocation,
  type UserSettings,
} from "@/lib/client/storage";
import type { TempUnit, WindUnit } from "@/lib/weather/units";
import type { TimeFormat } from "@/lib/weather/format";
import type { WeatherResponse } from "@/lib/weather/contract";
import type { LocationCandidate } from "@/lib/locations/types";
import { ApiError, createLocation, getWeather, invalidateWeatherCache } from "@/lib/client/api";
import { detectDefaultLocation } from "@/lib/client/geolocation";

interface AppStateContextValue {
  mounted: boolean;
  savedLocations: SavedLocation[];
  activeLocationKey: string | null;
  tempUnit: TempUnit;
  windUnit: WindUnit;
  timeFormat: TimeFormat;
  defaultHeroDay: HeroDay;
  notificationsEnabled: boolean;
  hapticsEnabled: boolean;
  weather: WeatherResponse | null;
  loading: boolean;
  error: string | null;
  setTempUnit: (unit: TempUnit) => void;
  setWindUnit: (unit: WindUnit) => void;
  setTimeFormat: (format: TimeFormat) => void;
  setDefaultHeroDay: (day: HeroDay) => void;
  setNotificationsEnabled: (enabled: boolean) => void;
  setHapticsEnabled: (enabled: boolean) => void;
  handleAddCandidate: (candidate: LocationCandidate) => Promise<void>;
  handleRemoveLocation: (key: string) => void;
  setActiveLocationKey: (key: string) => void;
  reloadWeather: () => void;
}

const AppStateContext = createContext<AppStateContextValue | null>(null);

function isAbortError(err: unknown): boolean {
  return err instanceof Error && err.name === "AbortError";
}

export function AppStateProvider({ children }: { children: React.ReactNode }) {
  const [mounted, setMounted] = useState(false);
  const [savedLocations, setSavedLocationsState] = useState<SavedLocation[]>([]);
  const [activeLocationKey, setActiveLocationKeyState] = useState<string | null>(null);
  const [tempUnit, setTempUnitState] = useState<TempUnit>("C");
  const [windUnit, setWindUnitState] = useState<WindUnit>("kmh");
  const [timeFormat, setTimeFormatState] = useState<TimeFormat>("12h");
  const [defaultHeroDay, setDefaultHeroDayState] = useState<HeroDay>("today");
  const [notificationsEnabled, setNotificationsEnabledState] = useState(true);
  const [hapticsEnabled, setHapticsEnabledState] = useState(true);

  const [weather, setWeather] = useState<WeatherResponse | null>(null);
  const [fetching, setFetching] = useState(false);
  const [adding, setAdding] = useState(false);
  const [locating, setLocating] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadToken, setReloadToken] = useState(0);

  const loading = fetching || adding || locating;

  const persistSettings = useCallback((next: Partial<UserSettings>) => {
    // Merge against storage rather than component state so rapid toggles cannot
    // clobber each other with stale values.
    setSettingsDb({ ...getSettings(), ...next });
  }, []);

  const handleTempUnitChange = (unit: TempUnit) => {
    setTempUnitState(unit);
    persistSettings({ tempUnit: unit });
  };

  const handleWindUnitChange = (unit: WindUnit) => {
    setWindUnitState(unit);
    persistSettings({ windUnit: unit });
  };

  const handleTimeFormatChange = (format: TimeFormat) => {
    setTimeFormatState(format);
    persistSettings({ timeFormat: format });
  };

  const handleDefaultHeroDayChange = (day: HeroDay) => {
    setDefaultHeroDayState(day);
    persistSettings({ defaultHeroDay: day });
  };

  const handleNotificationsChange = (enabled: boolean) => {
    setNotificationsEnabledState(enabled);
    persistSettings({ notificationsEnabled: enabled });
  };

  const handleHapticsChange = (enabled: boolean) => {
    setHapticsEnabledState(enabled);
    persistSettings({ hapticsEnabled: enabled });
    if (enabled && typeof navigator !== "undefined") navigator.vibrate?.(10);
  };

  const fetchWeather = useCallback(async (locationKey: string, signal: AbortSignal) => {
    setFetching(true);
    setError(null);
    try {
      const data = await getWeather(locationKey, signal);
      if (!signal.aborted) setWeather(data);
    } catch (err) {
      if (isAbortError(err)) return;
      if (err instanceof ApiError && err.code === "LOCATION_NOT_FOUND") {
        setError("That location is no longer registered.");
      } else if (err instanceof ApiError && err.code === "WEATHER_UNAVAILABLE") {
        setError("Weather data is temporarily unavailable. Try again shortly.");
      } else {
        setError(err instanceof Error ? err.message : "Could not load weather.");
      }
      if (!signal.aborted) setWeather(null);
    } finally {
      if (!signal.aborted) setFetching(false);
    }
  }, []);

  const handleAddCandidate = useCallback(async (candidate: LocationCandidate) => {
    setAdding(true);
    setError(null);
    try {
      const registered = await createLocation(candidate);
      const newLocation: SavedLocation = {
        key: registered.locationKey,
        name: candidate.name,
        country: candidate.country,
        countryCode: candidate.countryCode,
      };

      const existing = getSavedLocations();
      const updated = existing.some((loc) => loc.key === registered.locationKey)
        ? existing
        : [...existing, newLocation];

      setSavedLocationsState(updated);
      setSavedLocsDb(updated);
      setActiveLocationKeyState(registered.locationKey);
      setActiveLocDb(registered.locationKey);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "Failed to resolve and add that location."
      );
    } finally {
      setAdding(false);
    }
  }, []);

  const handleRemoveLocation = useCallback(
    (key: string) => {
      const updated = savedLocations.filter((loc) => loc.key !== key);
      setSavedLocationsState(updated);
      setSavedLocsDb(updated);

      if (activeLocationKey === key) {
        if (updated.length > 0) {
          setActiveLocationKeyState(updated[0].key);
          setActiveLocDb(updated[0].key);
        } else {
          setActiveLocationKeyState(null);
          setActiveLocDb(null);
          setWeather(null);
        }
      }
    },
    [activeLocationKey, savedLocations]
  );

  const handleSetActiveLocationKey = useCallback((key: string) => {
    setActiveLocationKeyState(key);
    setActiveLocDb(key);
  }, []);

  const reloadWeather = useCallback(() => {
    if (activeLocationKey) invalidateWeatherCache(activeLocationKey);
    setReloadToken((token) => token + 1);
  }, [activeLocationKey]);

  useEffect(() => {
    // Reading localStorage is a hydration step, so schedule the state updates
    // after mount instead of reading during render (which would mismatch SSR).
    let cancelled = false;
    const controller = new AbortController();

    queueMicrotask(async () => {
      if (cancelled) return;
      const saved = getSavedLocations();
      const storedActive = getActiveLocation();
      const settings = getSettings();

      setSavedLocationsState(saved);
      setTempUnitState(settings.tempUnit);
      setWindUnitState(settings.windUnit);
      setTimeFormatState(settings.timeFormat);
      setDefaultHeroDayState(settings.defaultHeroDay);
      setNotificationsEnabledState(settings.notificationsEnabled);
      setHapticsEnabledState(settings.hapticsEnabled);
      setMounted(true);

      // A stale active key (for example a location removed in another tab) must
      // not leave the dashboard pointing at a 404.
      const activeKey =
        storedActive && saved.some((loc) => loc.key === storedActive)
          ? storedActive
          : saved[0]?.key ?? null;

      if (activeKey) {
        setActiveLocationKeyState(activeKey);
        setActiveLocDb(activeKey);
        setLocating(false);
        return;
      }

      // No saved city: try GPS, then IP, then the built-in fallback.
      setLocating(true);
      try {
        const candidate = await detectDefaultLocation(controller.signal);
        if (!cancelled && !controller.signal.aborted) {
          await handleAddCandidate(candidate);
        }
      } catch (err) {
        if (!isAbortError(err)) {
          console.warn("Default location detection failed:", err);
        }
      } finally {
        if (!cancelled) setLocating(false);
      }
    });

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [handleAddCandidate]);

  useEffect(() => {
    const controller = new AbortController();

    queueMicrotask(() => {
      if (controller.signal.aborted) return;

      if (!activeLocationKey) {
        setWeather(null);
        setFetching(false);
        return;
      }

      // Abort the previous request so a fast location switch cannot paint the
      // previous city's weather under the new title.
      setWeather(null);
      void fetchWeather(activeLocationKey, controller.signal);
    });

    return () => controller.abort();
  }, [activeLocationKey, reloadToken, fetchWeather]);

  return (
    <AppStateContext.Provider
      value={{
        mounted,
        savedLocations,
        activeLocationKey,
        tempUnit,
        windUnit,
        timeFormat,
        defaultHeroDay,
        notificationsEnabled,
        hapticsEnabled,
        weather,
        loading,
        error,
        setTempUnit: handleTempUnitChange,
        setWindUnit: handleWindUnitChange,
        setTimeFormat: handleTimeFormatChange,
        setDefaultHeroDay: handleDefaultHeroDayChange,
        setNotificationsEnabled: handleNotificationsChange,
        setHapticsEnabled: handleHapticsChange,
        handleAddCandidate,
        handleRemoveLocation,
        setActiveLocationKey: handleSetActiveLocationKey,
        reloadWeather,
      }}
    >
      {children}
    </AppStateContext.Provider>
  );
}

export function useAppState() {
  const context = useContext(AppStateContext);
  if (!context) throw new Error("useAppState must be used within AppStateProvider");
  return context;
}

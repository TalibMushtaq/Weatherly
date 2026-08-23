"use client";

import React, { createContext, useContext, useState, useEffect, useCallback } from "react";
import {
  getSavedLocations,
  setSavedLocations as setSavedLocsDb,
  getActiveLocation,
  setActiveLocation as setActiveLocDb,
  getSettings,
  setSettings as setSettingsDb,
  type SavedLocation,
} from "@/lib/client/storage";
import type { TempUnit, WindUnit } from "@/lib/weather/units";
import type { NormalizedWeather } from "@/lib/weather/types";
import type { LocationCandidate } from "@/components/locations/LocationSearch";

export interface MockAlert {
  id: number;
  severity: "warning" | "watch";
  title: string;
  body: string;
  time: string;
}

const INITIAL_ALERTS: MockAlert[] = [
  {
    id: 1,
    severity: "warning",
    title: "Heavy rainfall expected",
    body: "Sustained rain with gusty winds is forecast from Thursday evening into Friday morning. Low-lying streets may pool.",
    time: "Issued 2h ago",
  },
  {
    id: 2,
    severity: "watch",
    title: "Cold snap moving in",
    body: "Temperatures fall sharply this weekend, with overnight lows near freezing possible by Sunday night.",
    time: "Issued 6h ago",
  },
];

const DEFAULT_TOKYO: LocationCandidate = {
  name: "Tokyo",
  country: "Japan",
  countryCode: "JP",
  latitude: 35.6895,
  longitude: 139.6917,
  timezone: "Asia/Tokyo",
};

interface AppStateContextValue {
  mounted: boolean;
  savedLocations: SavedLocation[];
  activeLocationKey: string | null;
  tempUnit: TempUnit;
  windUnit: WindUnit;
  weather: NormalizedWeather | null;
  loading: boolean;
  error: string | null;
  alerts: MockAlert[];
  activeTab: "today" | "8days";
  setActiveTab: (tab: "today" | "8days") => void;
  setTempUnit: (unit: TempUnit) => void;
  setWindUnit: (unit: WindUnit) => void;
  handleAddCandidate: (candidate: LocationCandidate) => Promise<void>;
  handleRemoveLocation: (key: string) => void;
  setActiveLocationKey: (key: string) => void;
  handleDismissAlert: (id: number) => void;
}

const AppStateContext = createContext<AppStateContextValue | null>(null);

export function AppStateProvider({ children }: { children: React.ReactNode }) {
  const [mounted, setMounted] = useState(false);
  const [activeTab, setActiveTab] = useState<"today" | "8days">("today");

  const [savedLocations, setSavedLocationsState] = useState<SavedLocation[]>([]);
  const [activeLocationKey, setActiveLocationKeyState] = useState<string | null>(null);
  const [tempUnit, setTempUnit] = useState<TempUnit>("C");
  const [windUnit, setWindUnit] = useState<WindUnit>("kmh");

  const [weather, setWeather] = useState<NormalizedWeather | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [alerts, setAlerts] = useState<MockAlert[]>(INITIAL_ALERTS);

  const handleAddCandidate = async (candidate: LocationCandidate) => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/locations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(candidate),
      });

      if (!res.ok) throw new Error("Failed to register location");

      const registered = await res.json() as { id: number; locationKey: string };
      const newLoc: SavedLocation = {
        key: registered.locationKey,
        name: candidate.name,
        country: candidate.country,
        countryCode: candidate.countryCode,
      };

      const existing = getSavedLocations();
      if (!existing.some((l) => l.key === registered.locationKey)) {
        const updated = [...existing, newLoc];
        setSavedLocationsState(updated);
        setSavedLocsDb(updated);
      }

      setActiveLocationKeyState(registered.locationKey);
      setActiveLocDb(registered.locationKey);
    } catch {
      setError("Failed to resolve and add location.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    queueMicrotask(() => {
      setMounted(true);
      const locs = getSavedLocations();
      const activeKey = getActiveLocation();
      const settings = getSettings();

      setSavedLocationsState(locs);
      setTempUnit(settings.tempUnit);
      setWindUnit(settings.windUnit);

      if (activeKey) {
        setActiveLocationKeyState(activeKey);
      } else if (locs.length > 0) {
        setActiveLocationKeyState(locs[0].key);
        setActiveLocDb(locs[0].key);
      } else {
        void handleAddCandidate(DEFAULT_TOKYO);
      }
    });
  }, []);

  const fetchWeather = useCallback(async (locationKey: string) => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/weather?location=${encodeURIComponent(locationKey)}`);
      if (res.status === 404) throw new Error("LOCATION_NOT_FOUND");
      if (!res.ok) throw new Error("WEATHER_UNAVAILABLE");
      const data = await res.json() as NormalizedWeather;
      setWeather(data);
    } catch (err) {
      if (err instanceof Error && err.message === "LOCATION_NOT_FOUND") {
        setError("Location not found in database.");
      } else {
        setError("Weather data temporarily unavailable. Try again later.");
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (activeLocationKey) {
      queueMicrotask(() => void fetchWeather(activeLocationKey));
    }
  }, [activeLocationKey, fetchWeather]);

  const handleTempUnitChange = (unit: TempUnit) => {
    setTempUnit(unit);
    setSettingsDb({ tempUnit: unit, windUnit });
  };

  const handleWindUnitChange = (unit: WindUnit) => {
    setWindUnit(unit);
    setSettingsDb({ tempUnit, windUnit: unit });
  };

  const handleRemoveLocation = (key: string) => {
    const updated = savedLocations.filter((l) => l.key !== key);
    setSavedLocationsState(updated);
    setSavedLocsDb(updated);

    if (activeLocationKey === key) {
      if (updated.length > 0) {
        setActiveLocationKeyState(updated[0].key);
        setActiveLocDb(updated[0].key);
      } else {
        setActiveLocationKeyState(null);
        setActiveLocDb("");
        setWeather(null);
      }
    }
  };

  const handleSetActiveLocationKey = (key: string) => {
    setActiveLocationKeyState(key);
    setActiveLocDb(key);
  };

  const handleDismissAlert = (id: number) => {
    setAlerts((prev) => prev.filter((a) => a.id !== id));
  };

  return (
    <AppStateContext.Provider
      value={{
        mounted,
        savedLocations,
        activeLocationKey,
        tempUnit,
        windUnit,
        weather,
        loading,
        error,
        alerts,
        activeTab,
        setActiveTab,
        setTempUnit: handleTempUnitChange,
        setWindUnit: handleWindUnitChange,
        handleAddCandidate,
        handleRemoveLocation,
        setActiveLocationKey: handleSetActiveLocationKey,
        handleDismissAlert,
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

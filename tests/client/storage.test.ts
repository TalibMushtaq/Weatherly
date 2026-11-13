import { describe, it, expect, afterEach, vi } from "vitest";
import {
  acknowledgeBeta,
  getActiveLocation,
  getSavedLocations,
  getSettings,
  hasAcknowledgedBeta,
  setActiveLocation,
  setSettings,
} from "@/lib/client/storage";

function installStorage(seed: Record<string, string> = {}) {
  const store = new Map(Object.entries(seed));
  const localStorageMock = {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => {
      store.set(key, value);
    },
    removeItem: (key: string) => {
      store.delete(key);
    },
  };

  vi.stubGlobal("window", {});
  vi.stubGlobal("localStorage", localStorageMock);
  return store;
}

describe("client storage", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("merges new settings fields into legacy payloads", () => {
    installStorage({ "musim:settings": JSON.stringify({ tempUnit: "F" }) });

    const settings = getSettings();

    expect(settings.tempUnit).toBe("F");
    expect(settings.windUnit).toBe("kmh");
    expect(settings.timeFormat).toBe("12h");
    expect(settings.defaultHeroDay).toBe("today");
  });

  it("persists and clears the active location", () => {
    installStorage();

    setActiveLocation("tokyo-jp");
    expect(getActiveLocation()).toBe("tokyo-jp");

    setActiveLocation(null);
    expect(getActiveLocation()).toBeNull();
  });

  it("drops malformed saved-location entries", () => {
    installStorage({
      "musim:savedLocations": JSON.stringify([
        { key: "tokyo-jp", name: "Tokyo", country: "Japan", countryCode: "JP" },
        { nope: true },
      ]),
    });

    expect(getSavedLocations()).toHaveLength(1);
  });

  it("persists beta acknowledgement", () => {
    installStorage();

    expect(hasAcknowledgedBeta()).toBe(false);
    acknowledgeBeta();
    expect(hasAcknowledgedBeta()).toBe(true);
  });

  it("round-trips settings", () => {
    installStorage();
    setSettings({ tempUnit: "C", windUnit: "mph", timeFormat: "24h", defaultHeroDay: "tomorrow", notificationsEnabled: false, hapticsEnabled: false });

    expect(getSettings()).toEqual({
      tempUnit: "C",
      windUnit: "mph",
      timeFormat: "24h",
      defaultHeroDay: "tomorrow",
      notificationsEnabled: false,
      hapticsEnabled: false,
    });
  });
});

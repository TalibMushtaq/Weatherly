import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { detectDefaultLocation, DEFAULT_LOCATION } from "@/lib/client/geolocation";
import * as api from "@/lib/client/api";
import type { LocationCandidate } from "@/lib/locations/types";

vi.mock("@/lib/client/api", () => ({
  reverseGeocode: vi.fn(),
  guessLocation: vi.fn(),
}));

const GPS_CANDIDATE: LocationCandidate = {
  name: "Mangaluru",
  country: "India",
  countryCode: "IN",
  latitude: 12.9141,
  longitude: 74.856,
  timezone: "Asia/Kolkata",
};

const IP_CANDIDATE: LocationCandidate = {
  name: "Mysuru",
  country: "India",
  countryCode: "IN",
  latitude: 12.2979,
  longitude: 76.6392,
  timezone: "Asia/Kolkata",
};

function stubNavigator(overrides: Partial<Navigator> = {}) {
  vi.stubGlobal("navigator", {
    permissions: {
      query: vi.fn().mockResolvedValue({ state: "prompt" }),
    },
    geolocation: {
      getCurrentPosition: vi.fn().mockImplementation((success) =>
        success({ coords: { latitude: 12.9141, longitude: 74.856 } })
      ),
    },
    ...overrides,
  });
}

describe("detectDefaultLocation", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    stubNavigator();
    vi.mocked(api.reverseGeocode).mockResolvedValue(GPS_CANDIDATE);
    vi.mocked(api.guessLocation).mockResolvedValue(IP_CANDIDATE);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("uses GPS coordinates and reverse geocoding when permission is granted", async () => {
    const candidate = await detectDefaultLocation();

    expect(candidate).toEqual(GPS_CANDIDATE);
    expect(api.reverseGeocode).toHaveBeenCalledWith(
      12.9141,
      74.856,
      expect.any(String),
      undefined
    );
    expect(api.guessLocation).not.toHaveBeenCalled();
  });

  it("falls back to the IP lookup when the browser denies geolocation", async () => {
    vi.stubGlobal("navigator", {
      permissions: {
        query: vi.fn().mockResolvedValue({ state: "denied" }),
      },
      geolocation: {
        getCurrentPosition: vi.fn(),
      },
    });

    const candidate = await detectDefaultLocation();

    expect(candidate).toEqual(IP_CANDIDATE);
    expect(navigator.geolocation.getCurrentPosition).not.toHaveBeenCalled();
    expect(api.reverseGeocode).not.toHaveBeenCalled();
  });

  it("falls back to IP when reverse geocoding fails", async () => {
    vi.mocked(api.reverseGeocode).mockRejectedValue(new Error("upstream down"));

    const candidate = await detectDefaultLocation();

    expect(candidate).toEqual(IP_CANDIDATE);
  });

  it("uses the built-in default when GPS and IP both fail", async () => {
    vi.mocked(api.reverseGeocode).mockRejectedValue(new Error("reverse down"));
    vi.mocked(api.guessLocation).mockRejectedValue(new Error("ip down"));

    const candidate = await detectDefaultLocation();

    expect(candidate).toEqual(DEFAULT_LOCATION);
  });
});

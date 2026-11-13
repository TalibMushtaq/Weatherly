import { describe, it, expect, beforeEach, vi } from "vitest";
import { fetchJson } from "@/lib/providers/http";
import {
  clearIpLocationCacheForTests,
  resolveCoordinates,
  resolveIpLocation,
} from "@/lib/locations/resolver";

vi.mock("@/lib/providers/http", () => ({
  fetchJson: vi.fn(),
}));

const REVERSE = {
  city: "Mangaluru",
  locality: "Mangaluru",
  principalSubdivision: "Karnataka",
  countryName: "India",
  countryCode: "IN",
  latitude: 12.9141,
  longitude: 74.856,
  localityInfo: {
    administrative: [
      { geonameId: 1269750, adminLevel: 2 },
      { geonameId: 1263780, adminLevel: 6 },
    ],
  },
};

const IP_RESPONSE = {
  success: true,
  city: "Mysuru",
  region: "Karnataka",
  country: "India",
  country_code: "IN",
  latitude: 12.2979,
  longitude: 76.6392,
  timezone: { id: "Asia/Kolkata" },
};

describe("location discovery", () => {
  beforeEach(() => {
    vi.mocked(fetchJson).mockReset();
    clearIpLocationCacheForTests();
  });

  it("reverse geocodes GPS coordinates and keeps the requested timezone", async () => {
    vi.mocked(fetchJson).mockResolvedValue(REVERSE);

    const candidate = await resolveCoordinates(12.9141, 74.856, "Asia/Kolkata");

    expect(candidate).toMatchObject({
      name: "Mangaluru",
      country: "India",
      countryCode: "IN",
      adminArea: "Karnataka",
      latitude: 12.9141,
      longitude: 74.856,
      timezone: "Asia/Kolkata",
      id: 1263780,
    });
    const [url, options] = vi.mocked(fetchJson).mock.calls[0];
    expect(String(url)).toContain("latitude=12.9141");
    expect(options).toMatchObject({ provider: "BigDataCloud reverse geocoding" });
  });

  it("falls back to locality when the reverse response has no city", async () => {
    vi.mocked(fetchJson).mockResolvedValue({ ...REVERSE, city: null, locality: "Surathkal" });

    const candidate = await resolveCoordinates(13, 74.8, "Asia/Kolkata");
    expect(candidate.name).toBe("Surathkal");
  });

  it("rejects an unusable reverse response", async () => {
    vi.mocked(fetchJson).mockResolvedValue({ ...REVERSE, countryCode: "IND" });
    await expect(resolveCoordinates(13, 74.8, "Asia/Kolkata")).rejects.toThrow();
  });

  it("looks up a public client IP and maps the IP timezone", async () => {
    vi.mocked(fetchJson).mockResolvedValue(IP_RESPONSE);

    const candidate = await resolveIpLocation("8.8.8.8");

    expect(candidate).toMatchObject({
      name: "Mysuru",
      countryCode: "IN",
      adminArea: "Karnataka",
      timezone: "Asia/Kolkata",
    });
    expect(String(vi.mocked(fetchJson).mock.calls[0][0])).toContain("8.8.8.8");
  });

  it("uses the server egress IP for private/loopback client addresses", async () => {
    vi.mocked(fetchJson).mockResolvedValue(IP_RESPONSE);

    await resolveIpLocation("127.0.0.1");

    expect(vi.mocked(fetchJson).mock.calls[0][0]).toBe("https://ipwho.is/");
  });

  it("caches IP results to avoid repeated third-party lookups", async () => {
    vi.mocked(fetchJson).mockResolvedValue(IP_RESPONSE);

    await resolveIpLocation("8.8.8.8");
    await resolveIpLocation("8.8.8.8");

    expect(fetchJson).toHaveBeenCalledTimes(1);
  });

  it("rejects a failed IP lookup response", async () => {
    vi.mocked(fetchJson).mockResolvedValue({ ...IP_RESPONSE, success: false });
    await expect(resolveIpLocation("8.8.8.8")).rejects.toThrow();
  });
});

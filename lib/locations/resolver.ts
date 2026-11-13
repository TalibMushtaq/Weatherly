import { z } from "zod";
import { fetchJson } from "@/lib/providers/http";
import { getConfig } from "@/lib/config/env";
import { isPublicIp } from "@/lib/http/client-ip";
import { isValidTimezone } from "./validation";
import type { LocationCandidate } from "./types";

export type { LocationCandidate } from "./types";

interface OpenMeteoGeocodingResult {
  id: number;
  name: string;
  latitude: number;
  longitude: number;
  timezone: string;
  country: string;
  country_code: string;
  admin1?: string;
}

interface OpenMeteoGeocodingResponse {
  results?: OpenMeteoGeocodingResult[];
}

export async function resolveLocation(query: string): Promise<LocationCandidate[]> {
  const url = new URL("https://geocoding-api.open-meteo.com/v1/search");
  url.searchParams.set("name", query);
  url.searchParams.set("count", "10");
  url.searchParams.set("language", "en");
  url.searchParams.set("format", "json");

  const data = await fetchJson<OpenMeteoGeocodingResponse>(url.toString(), {
    provider: "Open-Meteo geocoding",
    timeoutMs: getConfig().geocodingTimeoutMs,
  });

  if (!data.results || data.results.length === 0) {
    return [];
  }

  return data.results.map((r) => ({
    id: r.id,
    name: r.name,
    country: r.country,
    countryCode: r.country_code,
    adminArea: r.admin1,
    latitude: r.latitude,
    longitude: r.longitude,
    timezone: r.timezone,
  }));
}

// BigDataCloud's no-key client endpoint returns the city plus a geoname id we
// can reuse as a stable disambiguator for non-Latin city names.
const ReverseGeocodeSchema = z.object({
  city: z.string().nullable().optional(),
  locality: z.string().nullable().optional(),
  principalSubdivision: z.string().nullable().optional(),
  countryName: z.string(),
  countryCode: z.string(),
  latitude: z.number(),
  longitude: z.number(),
  localityInfo: z
    .object({
      administrative: z
        .array(
          z.object({
            geonameId: z.number().optional(),
            adminLevel: z.number().optional(),
          })
        )
        .optional(),
    })
    .optional(),
});

export async function resolveCoordinates(
  latitude: number,
  longitude: number,
  timezone: string
): Promise<LocationCandidate> {
  if (!isValidTimezone(timezone)) {
    throw new Error("Invalid timezone");
  }

  const url = new URL("https://api.bigdatacloud.net/data/reverse-geocode-client");
  url.searchParams.set("latitude", String(latitude));
  url.searchParams.set("longitude", String(longitude));
  url.searchParams.set("localityLanguage", "en");

  const raw = await fetchJson<unknown>(url.toString(), {
    provider: "BigDataCloud reverse geocoding",
    timeoutMs: getConfig().geocodingTimeoutMs,
  });
  const parsed = ReverseGeocodeSchema.parse(raw);

  const name = (
    parsed.city ||
    parsed.locality ||
    parsed.principalSubdivision ||
    parsed.countryName
  ).trim();
  const countryCode = parsed.countryCode.trim().toUpperCase();

  if (!name || !/^[A-Z]{2}$/.test(countryCode)) {
    throw new Error("Reverse geocoding returned no usable place");
  }

  const geonameId = parsed.localityInfo?.administrative
    ?.filter((entry) => entry.geonameId !== undefined)
    .sort((a, b) => (b.adminLevel ?? 0) - (a.adminLevel ?? 0))[0]?.geonameId;

  return {
    id: geonameId,
    name,
    country: parsed.countryName,
    countryCode,
    adminArea: parsed.principalSubdivision ?? undefined,
    latitude,
    longitude,
    timezone,
  };
}

const IpWhoSchema = z.object({
  success: z.boolean(),
  city: z.string().nullable().optional(),
  region: z.string().nullable().optional(),
  country: z.string(),
  country_code: z.string(),
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  timezone: z.object({ id: z.string() }).optional(),
});

const IP_CACHE_TTL_MS = 60 * 60 * 1000;
const ipCache = new Map<string, { candidate: LocationCandidate; expiresAt: number }>();

export function clearIpLocationCacheForTests(): void {
  ipCache.clear();
}

export async function resolveIpLocation(clientIp?: string): Promise<LocationCandidate> {
  // Private/loopback addresses cannot be looked up; ipwho.is without an IP uses
  // the server's egress address, which is the right fallback for local dev.
  const normalizedIp = clientIp?.replace(/^::ffff:/, "");
  const publicIp = normalizedIp && isPublicIp(normalizedIp) ? normalizedIp : undefined;
  const cacheKey = publicIp ?? "server-egress";
  const cached = ipCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.candidate;
  }

  const url = publicIp
    ? `https://ipwho.is/${encodeURIComponent(publicIp)}`
    : "https://ipwho.is/";

  const raw = await fetchJson<unknown>(url, {
    provider: "ipwho.is",
    timeoutMs: getConfig().geocodingTimeoutMs,
  });
  const parsed = IpWhoSchema.parse(raw);

  if (!parsed.success) {
    throw new Error("IP geolocation lookup failed");
  }

  const name = (parsed.city || parsed.region || parsed.country).trim();
  const countryCode = parsed.country_code.trim().toUpperCase();
  if (!name || !/^[A-Z]{2}$/.test(countryCode)) {
    throw new Error("IP geolocation returned no usable place");
  }

  const timezone = parsed.timezone?.id && isValidTimezone(parsed.timezone.id)
    ? parsed.timezone.id
    : "UTC";

  const candidate: LocationCandidate = {
    name,
    country: parsed.country,
    countryCode,
    adminArea: parsed.region ?? undefined,
    latitude: parsed.latitude,
    longitude: parsed.longitude,
    timezone,
  };

  ipCache.set(cacheKey, { candidate, expiresAt: Date.now() + IP_CACHE_TTL_MS });
  return candidate;
}

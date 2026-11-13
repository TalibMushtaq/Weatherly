"use client";

/**
 * Typed browser client for the Musim API. Components should not hand-roll
 * fetch calls: this keeps the wire types in one place and normalizes the
 * `{ error: { code, message } }` envelope into a typed ApiError.
 */

import type { LocationCandidate, LocationRegistration } from "@/lib/locations/types";
import type { ProviderSourceData, WeatherResponse } from "@/lib/weather/contract";
import { API_TTL, apiCache } from "./cache";

export class ApiError extends Error {
  readonly code: string;
  readonly status: number;

  constructor(code: string, message: string, status: number) {
    super(message);
    this.name = "ApiError";
    this.code = code;
    this.status = status;
  }
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const response = await fetch(path, init);

  if (!response.ok) {
    let code = "HTTP_ERROR";
    let message = `Request failed (${response.status})`;
    try {
      const body = (await response.json()) as { error?: { code?: string; message?: string } };
      code = body.error?.code ?? code;
      message = body.error?.message ?? message;
    } catch {
      // Non-JSON error body; keep the status-based fallback.
    }
    throw new ApiError(code, message, response.status);
  }

  return (await response.json()) as T;
}

export function getWeather(locationKey: string, signal?: AbortSignal): Promise<WeatherResponse> {
  return apiCache.fetch(`weather:${locationKey}`, API_TTL.weather, () =>
    request<WeatherResponse>(`/api/weather?location=${encodeURIComponent(locationKey)}`, {
      signal,
    })
  );
}

export function getSources(locationKey: string, signal?: AbortSignal): Promise<ProviderSourceData> {
  return apiCache.fetch(`sources:${locationKey}`, API_TTL.sources, () =>
    request<ProviderSourceData>(
      `/api/weather/${encodeURIComponent(locationKey)}/sources`,
      { signal }
    )
  );
}

export function searchLocations(q: string, signal?: AbortSignal): Promise<LocationCandidate[]> {
  const query = q.trim().toLowerCase();
  return apiCache.fetch(`search:${query}`, API_TTL.search, () =>
    request<LocationCandidate[]>(
      `/api/locations/search?q=${encodeURIComponent(q)}`,
      { signal }
    )
  );
}

export function reverseGeocode(
  latitude: number,
  longitude: number,
  timezone: string,
  signal?: AbortSignal
): Promise<LocationCandidate> {
  const key = `reverse:${latitude.toFixed(4)}:${longitude.toFixed(4)}:${timezone}`;
  return apiCache.fetch(key, API_TTL.reverse, () =>
    request<LocationCandidate>(
      `/api/locations/reverse?lat=${latitude}&lon=${longitude}&timezone=${encodeURIComponent(timezone)}`,
      { signal }
    )
  );
}

export function guessLocation(signal?: AbortSignal): Promise<LocationCandidate> {
  return apiCache.fetch("guess", API_TTL.guess, () =>
    request<LocationCandidate>("/api/locations/guess", { signal })
  );
}

export function createLocation(
  candidate: LocationCandidate,
  signal?: AbortSignal
): Promise<LocationRegistration> {
  return request<LocationRegistration>("/api/locations", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(candidate),
    signal,
  });
}

/** Remove cached weather/sources for one location (used by explicit retry). */
export function invalidateWeatherCache(locationKey: string): void {
  apiCache.delete(`weather:${locationKey}`);
  apiCache.delete(`sources:${locationKey}`);
}

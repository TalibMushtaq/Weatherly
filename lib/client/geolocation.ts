"use client";

import type { LocationCandidate } from "@/lib/locations/types";
import { guessLocation, reverseGeocode } from "./api";

/**
 * GPS-first default location with an IP fallback. The final Tokyo fallback keeps
 * the app usable when location permission is denied and the network lookup is
 * unavailable too.
 */
export const DEFAULT_LOCATION: LocationCandidate = {
  id: 1850147,
  name: "Tokyo",
  country: "Japan",
  countryCode: "JP",
  adminArea: "Tokyo",
  latitude: 35.6895,
  longitude: 139.6917,
  timezone: "Asia/Tokyo",
};

function isAbortError(err: unknown): boolean {
  return err instanceof Error && err.name === "AbortError";
}

function browserTimezone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  } catch {
    return "UTC";
  }
}

async function geolocationIsDenied(): Promise<boolean> {
  try {
    if (!navigator.permissions) return false;
    const status = await navigator.permissions.query({ name: "geolocation" });
    return status.state === "denied";
  } catch {
    return false;
  }
}

async function getGpsPosition(): Promise<{ latitude: number; longitude: number } | null> {
  if (typeof navigator === "undefined" || !("geolocation" in navigator)) {
    return null;
  }

  // Avoid provoking a permission prompt the user has already declined.
  if (await geolocationIsDenied()) return null;

  return new Promise((resolve) => {
    navigator.geolocation.getCurrentPosition(
      (position) =>
        resolve({
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
        }),
      () => resolve(null),
      {
        // A quick, coarse fix is enough for a default city; IP can take over if
        // the device cannot get a GPS lock in time.
        enableHighAccuracy: false,
        timeout: 6000,
        maximumAge: 10 * 60 * 1000,
      }
    );
  });
}

export async function detectDefaultLocation(
  signal?: AbortSignal
): Promise<LocationCandidate> {
  const position = await getGpsPosition();

  if (signal?.aborted) {
    throw new DOMException("Aborted", "AbortError");
  }

  if (position) {
    try {
      return await reverseGeocode(
        position.latitude,
        position.longitude,
        browserTimezone(),
        signal
      );
    } catch (err) {
      if (isAbortError(err)) throw err;
      // Fall through to the network-based guess.
    }
  }

  try {
    return await guessLocation(signal);
  } catch (err) {
    if (isAbortError(err)) throw err;
    return DEFAULT_LOCATION;
  }
}

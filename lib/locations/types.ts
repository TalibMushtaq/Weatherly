/**
 * Shared location shape used by the server resolver/service, the HTTP client,
 * and the search UI. Keeping one definition prevents the client from silently
 * dropping `id`/`adminArea` that the create endpoint depends on.
 */
export interface LocationCandidate {
  name: string;
  country: string;
  countryCode: string;
  latitude: number;
  longitude: number;
  timezone: string;
  id?: number;
  adminArea?: string;
}

export interface LocationRegistration {
  id: number;
  locationKey: string;
  created: boolean;
}

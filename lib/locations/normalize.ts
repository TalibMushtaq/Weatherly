function removeAccents(str: string): string {
  return str.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

/**
 * Builds the URL key for a location. Non-Latin names normalize to an empty
 * slug, and without the geocoding id every such city in a country would share
 * the same "-xx" key. The optional id keeps those entries addressable.
 */
export function toLocationKey(
  name: string,
  countryCode: string,
  fallbackId?: number
): string {
  const normalized = removeAccents(name)
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");

  const code = countryCode.toLowerCase().trim();
  const slug = normalized || (fallbackId !== undefined ? `loc-${fallbackId}` : "unknown");

  return `${slug}-${code}`;
}

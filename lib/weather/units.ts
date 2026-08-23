/** Convert Celsius to Fahrenheit */
export function celsiusToFahrenheit(c: number): number {
  return Math.round((c * 9) / 5 + 32);
}

/** Convert Fahrenheit to Celsius */
export function fahrenheitToCelsius(f: number): number {
  return Math.round(((f - 32) * 5) / 9);
}

/** Convert km/h to mph */
export function kmhToMph(kmh: number): number {
  return Math.round(kmh * 0.621371);
}

/** Convert km to miles */
export function kmToMiles(km: number): number {
  return Math.round(km * 0.621371 * 10) / 10;
}

export type TempUnit = 'C' | 'F';
export type WindUnit = 'kmh' | 'mph';

/** Numeric temperature in the requested unit, without the degree symbol — for layouts that render ° separately */
export function tempValue(c: number, unit: TempUnit): number {
  return unit === 'F' ? celsiusToFahrenheit(c) : c;
}

export function formatTemp(c: number, unit: TempUnit): string {
  return `${tempValue(c, unit)}°${unit}`;
}

export function formatWind(kmh: number, unit: WindUnit): string {
  return unit === 'mph' ? `${kmhToMph(kmh)} mph` : `${kmh} km/h`;
}

export function formatVisibility(km: number, unit: WindUnit): string {
  return unit === 'mph' ? `${kmToMiles(km)} mi` : `${km} km`;
}

export function uvLabel(uv: number): string {
  if (uv <= 2) return 'Low';
  if (uv <= 5) return 'Moderate';
  if (uv <= 7) return 'High';
  if (uv <= 10) return 'Very High';
  return 'Extreme';
}

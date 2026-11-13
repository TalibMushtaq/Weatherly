import { describe, it, expect } from 'vitest';
import { celsiusToFahrenheit, fahrenheitToCelsius, kmhToMph, kmToMiles, uvLabel } from "@/lib/weather/units";

describe('unit conversions', () => {
  it('celsiusToFahrenheit(0) === 32', () => expect(celsiusToFahrenheit(0)).toBe(32));
  it('celsiusToFahrenheit(100) === 212', () => expect(celsiusToFahrenheit(100)).toBe(212));
  it('fahrenheitToCelsius(32) === 0', () => expect(fahrenheitToCelsius(32)).toBe(0));
  it('fahrenheitToCelsius(212) === 100', () => expect(fahrenheitToCelsius(212)).toBe(100));
  it('kmhToMph(100) ≈ 62', () => expect(kmhToMph(100)).toBe(62));
  it('kmToMiles(10) ≈ 6.2', () => expect(kmToMiles(10)).toBe(6.2));
  it('uvLabel low/moderate/high/veryhigh/extreme', () => {
    expect(uvLabel(0)).toBe('Low');
    expect(uvLabel(3)).toBe('Moderate');
    expect(uvLabel(6)).toBe('High');
    expect(uvLabel(9)).toBe('Very High');
    expect(uvLabel(11)).toBe('Extreme');
  });
});

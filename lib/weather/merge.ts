import type { Confidence, NormalizedWeather, PartialWeather } from "./types";
import { CURRENT_SCHEMA_VERSION } from "./types";
import { MUSIM_LABELS, type MusimCondition } from "./conditions";

function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  if (sorted.length % 2 === 0) {
    return (sorted[mid - 1] + sorted[mid]) / 2;
  }
  return sorted[mid];
}

// Free-tier providers omit fields rather than sending zeros. Filtering here is
// what keeps a missing UV/visibility/precip reading from dragging the median.
function finiteValues(values: Array<number | null | undefined>): number[] {
  return values.filter(
    (value): value is number => typeof value === "number" && Number.isFinite(value)
  );
}

function medianOr(values: Array<number | null | undefined>, fallback: number): number {
  const finite = finiteValues(values);
  return finite.length > 0 ? median(finite) : fallback;
}

function maxOr(values: Array<number | null | undefined>, fallback: number): number {
  const finite = finiteValues(values);
  return finite.length > 0 ? Math.max(...finite) : fallback;
}

// Medians of two provider values can produce long floats (e.g. (30.3+30.33)/2 = 30.315);
// cap precision at one decimal so temperature displays stay clean across every consumer
function roundTo1Decimal(value: number): number {
  return Math.round(value * 10) / 10;
}

function roundInt(value: number): number {
  return Math.round(value);
}

// The merged label must belong to the winning code. Provider-specific labels
// ("Mainly clear", "Scattered clouds") differ for the same canonical code, so
// prefer the single canonical label for a stable UI.
function labelForCode(
  code: string,
  candidates: Array<{ code: string; label: string }>
): string {
  return (
    MUSIM_LABELS[code as MusimCondition] ??
    candidates.find((c) => c.code === code)?.label ??
    code
  );
}

function majorityVote<T>(values: T[]): T {
  const counts = new Map<T, number>();
  for (const v of values) {
    counts.set(v, (counts.get(v) ?? 0) + 1);
  }
  let best = values[0];
  let bestCount = 0;
  for (const [val, count] of counts) {
    if (count > bestCount) {
      best = val;
      bestCount = count;
    }
  }
  return best;
}

function circularMean(angles: number[]): number {
  if (angles.length === 0) return 0;
  if (angles.length === 1) return angles[0];

  const toRad = (d: number) => (d * Math.PI) / 180;
  const toDeg = (r: number) => (r * 180) / Math.PI;

  let sumSin = 0;
  let sumCos = 0;
  for (const a of angles) {
    sumSin += Math.sin(toRad(a));
    sumCos += Math.cos(toRad(a));
  }

  let avg = toDeg(Math.atan2(sumSin, sumCos));
  if (avg < 0) avg += 360;
  return Math.round(avg);
}

function firstNonEmpty(values: string[]): string {
  return values.find((value) => value.length > 0) ?? "";
}

function confidenceForCount(count: number): Confidence {
  if (count >= 3) return "high";
  if (count === 2) return "medium";
  return "low";
}

function mergeDaily(
  allDaily: Array<{ day: PartialWeather["daily"][number]; providerCount: number }>
): NormalizedWeather["daily"] {
  const byDate = new Map<string, Array<{ day: PartialWeather["daily"][number]; providerCount: number }>>();

  for (const entry of allDaily) {
    const existing = byDate.get(entry.day.date);
    if (existing) {
      existing.push(entry);
    } else {
      byDate.set(entry.day.date, [entry]);
    }
  }

  const merged: NormalizedWeather["daily"] = [];
  for (const [date, entries] of byDate) {
    const temps = entries.map((e) => e.day.temperatureMaxC);
    const minTemps = entries.map((e) => e.day.temperatureMinC);
    const precips = entries.map((e) => e.day.precipitationProbability);
    const conditions = entries.map((e) => e.day.condition.code);
    const winningCode = majorityVote(conditions);

    merged.push({
      date,
      temperatureMaxC: roundTo1Decimal(medianOr(temps, 0)),
      temperatureMinC: roundTo1Decimal(medianOr(minTemps, 0)),
      precipitationProbability: roundInt(medianOr(precips, 0)),
      condition: {
        code: winningCode,
        label: labelForCode(
          winningCode,
          entries.map((e) => e.day.condition)
        ),
      },
      // Providers disagree on which days expose astro data (OpenWeather's free
      // tier has none), so take the first provider that actually supplied it.
      sunrise: firstNonEmpty(entries.map((e) => e.day.sunrise)),
      sunset: firstNonEmpty(entries.map((e) => e.day.sunset)),
      // Confidence is per date, matching design/decisions.md: days 4-8 often
      // only have Open-Meteo coverage and should surface as low confidence.
      confidence: confidenceForCount(entries.length),
    });
  }

  return merged.sort((a, b) => a.date.localeCompare(b.date));
}

export function mergeWeather(partials: PartialWeather[]): NormalizedWeather {
  if (partials.length === 0) {
    throw new Error("Cannot merge zero partials");
  }

  const succeededCount = partials.length;

  const current = {
    temperatureC: roundTo1Decimal(medianOr(partials.map((p) => p.current.temperatureC), 0)),
    feelsLikeC: roundTo1Decimal(medianOr(partials.map((p) => p.current.feelsLikeC), 0)),
    humidity: roundInt(medianOr(partials.map((p) => p.current.humidity), 0)),
    pressureHpa: roundInt(medianOr(partials.map((p) => p.current.pressureHpa), 0)),
    visibilityKm: roundTo1Decimal(medianOr(partials.map((p) => p.current.visibilityKm), 10)),
    precipitationProbability: roundInt(
      medianOr(partials.map((p) => p.current.precipitationProbability), 0)
    ),
    uvIndex: roundInt(maxOr(partials.map((p) => p.current.uvIndex), 0)),
    wind: {
      speedKmh: roundTo1Decimal(medianOr(partials.map((p) => p.current.wind.speedKmh), 0)),
      directionDegrees: circularMean(
        finiteValues(partials.map((p) => p.current.wind.directionDegrees))
      ),
      directionLabel: "",
    },
    condition: {
      code: majorityVote(partials.map((p) => p.current.condition.code)),
      label: labelForCode(
        majorityVote(partials.map((p) => p.current.condition.code)),
        partials.map((p) => p.current.condition)
      ),
    },
  };

  // Derive wind label from merged direction
  const dirs = ["N", "NNE", "NE", "ENE", "E", "ESE", "SE", "SSE",
                "S", "SSW", "SW", "WSW", "W", "WNW", "NW", "NNW"];
  const idx = Math.round(current.wind.directionDegrees / 22.5) % 16;
  current.wind.directionLabel = dirs[idx];

  // Merge daily per-day with independent confidence
  const allDailyEntries: Array<{ day: PartialWeather["daily"][number]; providerCount: number }> = [];
  for (const partial of partials) {
    for (const day of partial.daily) {
      allDailyEntries.push({ day, providerCount: succeededCount });
    }
  }
  const daily = mergeDaily(allDailyEntries);

  // sources is always overwritten by the caller (collector.ts) with actual
  // provider names and measured latency. We return an empty array here so
  // the type is satisfied, but callers must not rely on this value.
  return {
    location: partials[0].location,
    current,
    daily,
    fetchedAt: new Date().toISOString(),
    sources: [],
    confidence: confidenceForCount(succeededCount),
    schemaVersion: CURRENT_SCHEMA_VERSION,
  };
}

export function computeDayConfidence(
  date: string,
  allPartials: PartialWeather[]
): Confidence {
  const count = allPartials.filter((partial) =>
    partial.daily.some((day) => day.date === date)
  ).length;
  return confidenceForCount(count);
}

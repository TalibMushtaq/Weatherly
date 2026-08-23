import type { NormalizedWeather } from "./types";
import { CURRENT_SCHEMA_VERSION } from "./types";
import { MUSIM_LABELS, type MusimCondition } from "./conditions";

type PartialWeather = Omit<NormalizedWeather, "sources" | "confidence"> & {
  sources?: NormalizedWeather["sources"];
};

function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  if (sorted.length % 2 === 0) {
    return (sorted[mid - 1] + sorted[mid]) / 2;
  }
  return sorted[mid];
}

// Medians of two provider values can produce long floats (e.g. (30.3+30.33)/2 = 30.315);
// cap precision at one decimal so temperature displays stay clean across every consumer
function roundTo1Decimal(value: number): number {
  return Math.round(value * 10) / 10;
}

// The merged label must belong to the winning code: taking entries[0]'s label lets a
// single provider's unmapped-condition fallback ("Unknown") leak into the whole payload
// Condition codes are plain strings in NormalizedWeather; the cast is safe because
// every producer derives codes from getCondition(), which only emits MusimConditions
function labelForCode(
  code: string,
  candidates: Array<{ code: string; label: string }>
): string {
  return candidates.find((c) => c.code === code)?.label ?? MUSIM_LABELS[code as MusimCondition];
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

function circularMedian(angles: number[]): number {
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

function mergeDaily(
  allDaily: Array<{ day: NormalizedWeather["daily"][number]; providerCount: number }>
): NormalizedWeather["daily"] {
  const byDate = new Map<string, Array<{ day: NormalizedWeather["daily"][number]; providerCount: number }>>();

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
    const providerCount = Math.max(...entries.map((e) => e.providerCount));

    merged.push({
      date,
      temperatureMaxC: roundTo1Decimal(median(temps)),
      temperatureMinC: roundTo1Decimal(median(minTemps)),
      precipitationProbability: median(precips),
      condition: {
        code: majorityVote(conditions),
        label: labelForCode(
          majorityVote(conditions),
          entries.map((e) => e.day.condition)
        ),
      },
      sunrise: entries[0].day.sunrise,
      sunset: entries[0].day.sunset,
    });
  }

  return merged.sort((a, b) => a.date.localeCompare(b.date));
}

function confidenceForCount(count: number): "high" | "medium" | "low" {
  if (count >= 3) return "high";
  if (count === 2) return "medium";
  return "low";
}

export function mergeWeather(
  partials: Array<PartialWeather>
): NormalizedWeather {
  if (partials.length === 0) {
    throw new Error("Cannot merge zero partials");
  }

  const succeededCount = partials.length;

  const current = {
    temperatureC: roundTo1Decimal(median(partials.map((p) => p.current.temperatureC))),
    feelsLikeC: roundTo1Decimal(median(partials.map((p) => p.current.feelsLikeC))),
    humidity: median(partials.map((p) => p.current.humidity)),
    pressureHpa: median(partials.map((p) => p.current.pressureHpa)),
    visibilityKm: median(partials.map((p) => p.current.visibilityKm)),
    precipitationProbability: median(partials.map((p) => p.current.precipitationProbability)),
    uvIndex: Math.max(...partials.map((p) => p.current.uvIndex)),
    wind: {
      speedKmh: median(partials.map((p) => p.current.wind.speedKmh)),
      directionDegrees: circularMedian(partials.map((p) => p.current.wind.directionDegrees)),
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
  const allDailyEntries: Array<{ day: NormalizedWeather["daily"][number]; providerCount: number }> = [];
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
  dayIndex: number,
  allPartials: Array<PartialWeather>
): "high" | "medium" | "low" {
  let count = 0;
  for (const partial of allPartials) {
    if (partial.daily[dayIndex]) {
      count++;
    }
  }
  return confidenceForCount(count);
}

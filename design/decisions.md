## Provider tier

**Decision:** Accept degraded tiers — use free tiers for all three providers.

**Rationale:** No API costs. Days 1–3 get full 3-provider merge (high confidence). Days 4–8 only get Open-Meteo data (low confidence). This is acceptable for v1; paid tiers can be added later if full 8-day multi-provider coverage is needed.

**Implications:**
- Open-Meteo (free, no key): up to 16 days forecast
- OpenWeather free tier: 5-day / 3-hour blocks only — no daily forecast beyond day 5
- WeatherAPI free tier: daily forecast capped at 3 days
- Per-forecast-day confidence must be computed independently per day (plan §14)

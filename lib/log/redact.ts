// Known keys are redacted before any message is persisted or logged. Provider
// error strings are already sanitized by lib/providers/http.ts, but this is the
// last line of defence for messages that embed request URLs.
export function redactSecrets(message: string | null): string | null {
  if (!message) return null;
  let result = message;
  for (const secret of [process.env.OPENWEATHER_API_KEY, process.env.WEATHERAPI_API_KEY]) {
    if (secret) result = result.replaceAll(secret, "[REDACTED]");
  }
  return result;
}

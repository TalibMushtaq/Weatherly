import { isIP } from "node:net";

/** First hop from the proxy headers, or a local placeholder for direct dev access. */
export function clientIpFromHeaders(headers: Headers): string {
  const forwarded = headers.get("x-forwarded-for");
  const realIp = headers.get("x-real-ip");
  return forwarded?.split(",")[0]?.trim() || realIp || "local";
}

/**
 * ipwho.is returns an error for private/loopback addresses, so callers use this
 * to decide between looking up the client IP and the server's egress IP.
 */
export function isPublicIp(ip: string): boolean {
  const value = ip.replace(/^::ffff:/, "");
  const version = isIP(value);

  if (version === 4) {
    const [a, b] = value.split(".").map(Number);
    if (a === 10 || a === 127 || a === 0) return false;
    if (a === 169 && b === 254) return false;
    if (a === 172 && b >= 16 && b <= 31) return false;
    if (a === 192 && b === 168) return false;
    if (a === 100 && b >= 64 && b <= 127) return false;
    return true;
  }

  if (version === 6) {
    const lower = value.toLowerCase();
    return !(
      lower === "::1" ||
      lower === "::" ||
      lower.startsWith("fc") ||
      lower.startsWith("fd") ||
      lower.startsWith("fe80")
    );
  }

  return false;
}

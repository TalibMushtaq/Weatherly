import type { NextConfig } from "next";

const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  // GPS is a product feature; camera/microphone are not.
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(self)" },
  // A minimal CSP that blocks framing/injection vectors without interfering with
  // Next's inline bootstrap scripts or the app's inline styles.
  { key: "Content-Security-Policy", value: "frame-ancestors 'none'; base-uri 'self'; object-src 'none'" },
];

if (process.env.NODE_ENV === "production") {
  securityHeaders.push({
    key: "Strict-Transport-Security",
    value: "max-age=63072000; includeSubDomains; preload",
  });
}

const nextConfig: NextConfig = {
  poweredByHeader: false,
  compress: true,
  // Keep the Postgres driver outside the server bundle so optional/native
  // dependencies resolve correctly on Vercel and Docker.
  serverExternalPackages: ["pg"],
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
};

export default nextConfig;

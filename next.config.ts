import type { NextConfig } from "next";

const contentSecurityPolicy = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://maps.googleapis.com https://maps.gstatic.com",
  "style-src 'self' 'unsafe-inline' https://api.fontshare.com https://fonts.googleapis.com",
  "font-src 'self' data: https://cdn.fontshare.com https://fonts.gstatic.com https://tiles.openfreemap.org",
  "img-src 'self' data: blob: https://*.arcgisonline.com https://*.arcgis.com https://*.basemaps.cartocdn.com https://tiles.openfreemap.org https://s3.amazonaws.com https://maps.googleapis.com https://maps.gstatic.com https://*.ggpht.com",
  "connect-src 'self' https://tiles.openfreemap.org https://*.arcgisonline.com https://*.arcgis.com https://*.basemaps.cartocdn.com https://s3.amazonaws.com https://maps.googleapis.com https://tile.googleapis.com https://api.postcodes.io https://api.open-meteo.com https://air-quality-api.open-meteo.com https://environment.data.gov.uk https://api.carbonintensity.org.uk",
  "worker-src 'self' blob:",
  "media-src 'self' blob:",
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self'",
].join("; ");

const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "microphone=(self), camera=(), geolocation=()" },
  { key: "X-DNS-Prefetch-Control", value: "on" },
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin-allow-popups" },
  { key: "Content-Security-Policy", value: contentSecurityPolicy },
];

const nextConfig: NextConfig = {
  output: "standalone",
  poweredByHeader: false,
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: securityHeaders,
      },
    ];
  },
};

export default nextConfig;

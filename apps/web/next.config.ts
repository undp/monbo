import type { NextConfig } from "next";

const reportOnlyDirectives = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline' https://*.googleapis.com https://*.gstatic.com https://*.google.com",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "img-src 'self' data: blob: https:",
  "font-src 'self' data: https://fonts.gstatic.com",
  "connect-src 'self' https:",
  "worker-src 'self' blob:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
];

const nextConfig: NextConfig = {
  output: "standalone",
  poweredByHeader: false,
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Content-Security-Policy", value: "frame-ancestors 'none'" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Strict-Transport-Security", value: "max-age=31536000" },
          {
            key: "Referrer-Policy",
            value: "strict-origin-when-cross-origin",
          },
          {
            // The API origin is only known at container start, so the policy
            // cannot name it; it blocks nothing until a change enforces it.
            key: "Content-Security-Policy-Report-Only",
            value: reportOnlyDirectives.join("; "),
          },
        ],
      },
    ];
  },
  // The documentation page reads its Markdown from disk (see
  // src/utils/documentationContent.ts). It is prerendered, but should it ever
  // render at runtime, the files must be in the standalone output.
  outputFileTracingIncludes: {
    "/[locale]/documentation": ["./src/content/documentation/**/*"],
  },
  experimental: {
    // The default locale has no URL prefix, so the client predictor reads
    // /documentation as /[locale] and prefetches it forever after a language
    // change. See openspec/changes/archive/*-disable-optimistic-routing.
    optimisticRouting: false,
  },
  turbopack: {
    // The repo root carries its own pnpm-lock.yaml for the orchestrator (see
    // the root package.json), so Turbopack's lockfile-based root inference
    // picks the wrong directory and warns. Pin it to this package.
    root: __dirname,
  },
};

export default nextConfig;

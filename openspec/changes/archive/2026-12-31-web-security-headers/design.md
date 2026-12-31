## Context

`apps/web/next.config.ts:3-23` holds `output: "standalone"`, file tracing, the
optimistic-routing switch and the Turbopack root; it defines no `headers()`.
`apps/web/src/proxy.tsx:24-50` redirects retired routes and runs the locale router;
its matcher skips `api`, `static`, files with an extension and `_next`
(`proxy.tsx:53-55`), so headers set there would miss the static assets.
`apps/web/src/config/nextConfig.test.ts:1-9` already imports the config and pins one of
its settings.

The API URL is not known at build time: the image is built with
`__NEXT_PUBLIC_API_URL__` placeholders that `apps/web/entrypoint.sh:17-23` replaces in
`.next/static/**/*.js` when the container starts. `headers()` is evaluated at build,
so a policy cannot name the API origin.

The browser loads, besides the app's own origin: the Google Maps JavaScript API
(`@vis.gl/react-google-maps`, `apps/web/package.json:33`); the PDF worker from the app
itself (`new Worker(new URL("./reportPdf.worker.tsx", import.meta.url))`,
`apps/web/src/workers/reportPdfClient.ts:86-89`); the PDF fonts from `/fonts/roboto/`
(`apps/web/src/utils/report.tsx:43-60`); and the page fonts, which `next/font` serves
from the app (`apps/web/src/app/[locale]/layout.tsx:2,25`).

## Decisions

### D1. Headers in `next.config.ts`, on `/:path*`

One `headers()` entry with `source: "/:path*"` covers pages and static assets, which
the proxy's matcher would miss. The values are fixed, so build-time evaluation is not a
limitation. `poweredByHeader: false` removes `X-Powered-By`.

### D2. The enforced headers

| Header | Value | Why |
|---|---|---|
| `X-Frame-Options` | `DENY` | No site embeds Monbo (decision). For older browsers |
| `Content-Security-Policy` | `frame-ancestors 'none'` | The modern framing control. `frame-ancestors` is ignored in a report-only policy, so it goes in its own enforced header |
| `X-Content-Type-Options` | `nosniff` | |
| `Strict-Transport-Security` | `max-age=31536000` | No `includeSubDomains` and no `preload`: the hosts are subdomains of a shared Azure domain. Browsers ignore it over plain HTTP (local `next dev`) |
| `Referrer-Policy` | `strict-origin-when-cross-origin` | Keeps paths and query strings out of cross-origin referrers |

### D3. The report-only policy

`Content-Security-Policy-Report-Only` with these directives, joined by `; `:

- `default-src 'self'`
- `script-src 'self' 'unsafe-inline' https://*.googleapis.com https://*.gstatic.com https://*.google.com`
- `style-src 'self' 'unsafe-inline' https://fonts.googleapis.com`
- `img-src 'self' data: blob: https:`
- `font-src 'self' data: https://fonts.gstatic.com`
- `connect-src 'self' https:`
- `worker-src 'self' blob:`
- `object-src 'none'`
- `base-uri 'self'`
- `form-action 'self'`

`'unsafe-inline'` on scripts: Next's inline bootstrap scripts carry no nonce today;
removing it is part of the enforcing change. `connect-src https:`: the API origin is
set at container start (Context), so the report-only policy cannot name it. The Google
origins follow the Maps JavaScript API's documented allowlist. The directive list
lives as an array in `next.config.ts`, so the test can check each directive.

### D4. Test

`apps/web/src/config/nextConfig.test.ts` calls `await nextConfig.headers()` and asserts
the `/:path*` entry carries each header of D2 with its exact value, that the
report-only policy contains `object-src 'none'`, `frame-ancestors` only in the enforced
header, and `poweredByHeader === false`.

## Data shape, API contract, cross-stack wiring

N/A: the change sets response headers in the web server only. No API route, model or
environment variable changes.

## Signal tracing

The report-only policy emits a signal: a CSP violation report.

- **Emitter:** the browser, when a resource breaks the report-only policy.
- **Consumer:** whoever writes the enforcing change. They open the browser console on
  the flows (upload, map, analysis, PDF) and tune the directives.
- **State change:** N/A. A report-only policy blocks nothing.
- **External record:** the browser console only. There is no reporting endpoint
  (Non-goals).

## Hazards

- `apps/web/next.config.ts`: a redirect defined here loops in the standalone server
  (`apps/web/src/proxy.tsx:7-10`); headers are a different mechanism, but the build
  must be checked (`pnpm run build`). Earlier changes here: #233 (optimistic routing).
- `apps/web/src/config/nextConfig.test.ts`: none known.

## Alternatives rejected

- Headers in `proxy.tsx`: its matcher skips static files and `_next`.
- An enforced CSP now: one missed origin would break the map or the PDF (decision).
- Naming the API origin in the policy: it is only known at container start; it would
  need the proxy to read the environment at runtime, for a policy that blocks nothing.

## Failure modes

- A report-only violation blocks nothing, so a wrong directive cannot break the app.
- An enforced header could break a legitimate embed: none exists (decision).

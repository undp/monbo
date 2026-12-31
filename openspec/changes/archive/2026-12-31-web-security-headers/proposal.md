## Why

The web app sends no security headers: no `Content-Security-Policy`, no
`X-Frame-Options`, no `Strict-Transport-Security`, no `X-Content-Type-Options`, and it
still announces `X-Powered-By: Next.js` (`apps/web/next.config.ts:3-23` sets none, and
`apps/web/src/proxy.tsx` only redirects and routes locales). Any page, `/admin`
included, can be framed by another site, and there is no browser-side defence in depth
should a script injection ever appear. The admin session token lives in
`sessionStorage` (`apps/web/src/context/AdminSessionContext.tsx:19`), which raises the
value of that defence.

## What Changes

- `next.config.ts` sends, on every route:
  - `X-Frame-Options: DENY` and an enforced `Content-Security-Policy: frame-ancestors 'none'`,
    so no site can frame Monbo;
  - `X-Content-Type-Options: nosniff`;
  - `Strict-Transport-Security: max-age=31536000`;
  - `Referrer-Policy: strict-origin-when-cross-origin`;
  - a `Content-Security-Policy-Report-Only` policy that blocks nothing and reports
    violations in the browser console, to tune a real policy before it is enforced.
- `poweredByHeader: false`: no more `X-Powered-By`.
- A test pins every header and its value.

## Non-goals

- Enforcing a full CSP. It comes in its own change, once the report-only policy has
  been checked in the browser against the map, the PDF worker and the API.
- A reporting endpoint (`report-uri` / `report-to`): violations show only in the
  browser console.
- `Permissions-Policy`: "Mi ubicación" uses geolocation, and nothing else was asked.
- API response headers and the `/health` payload (left as they are by decision).

## Impact

- Web: `apps/web/next.config.ts`, `apps/web/src/config/nextConfig.test.ts`.
- No contract, no environment variable, no infrastructure change.

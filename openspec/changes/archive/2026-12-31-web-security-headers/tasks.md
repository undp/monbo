Run web commands from `apps/web`. Group 1 writes only the config, group 2 only its test;
they are disjoint.

## 1. Headers

Files: apps/web/next.config.ts

- [x] 1.1 Add `poweredByHeader: false` (design D1).
- [x] 1.2 Add `async headers()` with one entry, `source: "/:path*"`, carrying the five
  headers of design D2 with their exact values.
- [x] 1.3 Build the report-only policy from an array of the directives of design D3,
  joined with `"; "`, and send it as `Content-Security-Policy-Report-Only`.

## 2. Tests

Files: apps/web/src/config/nextConfig.test.ts

- [x] 2.1 Regression guard: the `/:path*` entry sends `X-Frame-Options: DENY`.
  Mutant: `node "${INVENTURES_PIPELINE_HOME:-$HOME/.inventures-pipeline}/current/runtime/falsify.mjs" --file apps/web/next.config.ts --find "\"DENY\"" --replace "\"SAMEORIGIN\"" --test "cd apps/web && pnpm exec vitest run src/config/nextConfig.test.ts"`.
- [x] 2.2 Regression guard: the enforced `Content-Security-Policy` is exactly
  `frame-ancestors 'none'`, and the report-only policy has no `frame-ancestors`.
  Mutant: `--find "frame-ancestors 'none'" --replace "frame-ancestors 'self'"`.
- [x] 2.3 Regression guard: `X-Content-Type-Options: nosniff`,
  `Strict-Transport-Security: max-age=31536000` and
  `Referrer-Policy: strict-origin-when-cross-origin`.
  Mutant: `--find "max-age=31536000" --replace "max-age=0"`.
- [x] 2.4 Regression guard: the report-only policy contains `object-src 'none'` and
  `default-src 'self'`. Mutant: `--find "\"object-src 'none'\"" --replace "\"object-src 'self'\""`.
- [x] 2.5 Regression guard: `poweredByHeader` is `false`.
  Mutant: `--find "poweredByHeader: false" --replace "poweredByHeader: true"`.

  (2.2–2.5 use the same `--file` and `--test` as 2.1.) These are regression guards: the
  headers do not exist before the change, so each test is written with the change and
  falsified by its mutant on the post-change tree.

## 3. Checks

- [x] 3.1 From `apps/web`: `pnpm exec vitest run src/config/nextConfig.test.ts`,
  `pnpm exec tsc --noEmit`, `pnpm run lint` and `pnpm run build` (the build proves the
  standalone server accepts the headers).

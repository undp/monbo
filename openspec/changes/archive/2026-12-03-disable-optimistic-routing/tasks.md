Small change: 2 files under `apps/web`. Run the test with `pnpm exec vitest run <path>` from
`apps/web`.

## 1. Turn off optimistic routing
Files: apps/web/next.config.ts, apps/web/src/config/nextConfig.test.ts

- [x] 1.1 Add `src/config/nextConfig.test.ts`: import the default export of `../../next.config`
  and assert `experimental?.optimisticRouting` is `false`. The test's name and a one-line comment
  say why (the unprefixed default locale makes one-segment Spanish paths ambiguous with
  `/[locale]`, and the predictor loops on `/documentation` after a language change).
  **Fix tripwire**: red before 1.2 (`undefined`).
- [x] 1.2 In `next.config.ts`, add `experimental: { optimisticRouting: false }` with a short
  comment pointing to the cause; leave `output`, `outputFileTracingIncludes` and `turbopack`
  untouched.
- [x] 1.3 Mutant (post-change tree):
  `--file apps/web/next.config.ts --find 'optimisticRouting: false' --replace 'optimisticRouting: true' --test apps/web/src/config/nextConfig.test.ts` → red.

## 2. Verification

- [x] 2.1 Manual (needs a production build's prefetching, not automatable in jsdom): `next build`
  and `next start -p 3100` with `.env.development` loaded (never stop the :3000 dev server); open
  `/en`, switch to Español and count RSC requests for 3 s with the Playwright script
  `/private/tmp/claude-501/-Users-tuti-Desktop-monbo/78fcaa9e-0605-4158-b8eb-5bf6e1d5fddd/scratchpad/loop.cjs`
  (`node loop.cjs en es`): a few dozen at most, no repeated `/documentation`. Stop the :3100
  server afterwards. Report the counts.

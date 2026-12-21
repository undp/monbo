# Tasks — parse-refusal-messages-web

Requires `parse-refusal-codes-api` applied (`ParseRefusal` in `src/api/schema.d.ts`). Run commands from `apps/web`.

## 1. Fix tripwires (write first, observe red)
Files: apps/web/src/components/page/polygonsValidation/PolygonsValidationUploadDataPageContent.test.tsx, apps/web/src/components/page/territorialAnalysis/TerritorialAnalysisUploadDataPageContent.test.tsx

- [x] 1.1 In both page tests (they mock `@/api/farms`), make `generateFarmsData` reject with `new ParseFarmsRequestError({ code: "open_ring", message: "…", params: { farmId: "OPEN-RING-01" } })` and assert the snackbar shows the Spanish `open_ring` text naming `OPEN-RING-01`. **Fix tripwires**: observed red with `pnpm exec vitest run <file>` on the pre-change tree (the class doesn't exist and the page shows the generic text; create a local stand-in in the test only if needed to see the assertion fail, then switch to the real import).
- [x] 1.2 Same files, **regression guard**: a plain `Error` still shows "No se pudieron procesar los datos de las parcelas".

## 2. Read the refusal
Files: apps/web/src/api/farms.ts, apps/web/src/api/farms.test.ts, apps/web/src/interfaces/Farm.ts

- [x] 2.1 `interfaces/Farm.ts`: re-export `ParseRefusal` (design.md Decision 1).
- [x] 2.2 `api/farms.ts`: `ParseFarmsRequestError`, `isParseRefusal` and the non-OK branch of `generateFarmsData` (Decision 2).
- [x] 2.3 New `api/farms.test.ts` (stub `fetch` as `api/adminUsage.test.ts:5-8` does; this is the API layer's own test): a 400 with a coded `detail` rejects with `ParseFarmsRequestError` carrying it; a 400 with a string `detail`, a 500 with an HTML body and a 200 keep today's behaviour. **Regression guard** mutant: `--find 'throw new ParseFarmsRequestError(detail)' --replace 'throw new Error("Error on parse farms")'` in `src/api/farms.ts` → red.

## 3. Translate and show it
Files: apps/web/src/utils/parseRefusalMessage.ts, apps/web/src/utils/parseRefusalMessage.test.ts, apps/web/src/components/page/polygonsValidation/PolygonsValidationUploadDataPageContent.tsx, apps/web/src/components/page/territorialAnalysis/TerritorialAnalysisUploadDataPageContent.tsx, apps/web/src/locales/es/common.json, apps/web/src/locales/en/common.json

- [x] 3.1 `utils/parseRefusalMessage.ts` with the `satisfies Record<ParseRefusal["code"], true>` list (Decision 3).
- [x] 3.2 `locales/{es,en}/common.json`: `parseRefusals.<code>` for every code (Decision 5; English mirrors the Spanish with the same placeholders).
- [x] 3.3 Both pages: the snackbar message is `parseRefusalMessage(error, t)` (Decision 4).
- [x] 3.4 `utils/parseRefusalMessage.test.ts` (**regression guards**), with `createTestI18n` in `es` and `en`: every code of the list has a key in both locales and its text contains each placeholder's value (iterate the list with sample params); `open_ring` in `es` equals the spec text; an unknown code and a plain `Error` give the generic text. Mutant: `--find 'common:parseRefusals:' --replace 'common:parseRefusal:'` in `src/utils/parseRefusalMessage.ts` → red.

## 4. Verify
Files: (none written)

- [ ] 4.1 From `apps/web`: `pnpm exec tsc --noEmit`, `pnpm run lint`, `pnpm test`. All green.
- [x] 4.2 Run the mutants of 2.3 and 3.4 with `falsify.mjs` and record them red.

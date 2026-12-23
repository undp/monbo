Groups 1–3 write disjoint files. Group 4 writes test files only. Run web commands from `apps/web`. Mutants run with `node "${INVENTURES_PIPELINE_HOME:-$HOME/.inventures-pipeline}/current/runtime/falsify.mjs" --file <file> --find <find> --replace <replace> --test <test>`. Tests mock `@/api/*`, never `fetch` (CLAUDE.md).

## 1. API client and URL

Files: apps/web/src/api/uploadReports.ts, apps/web/src/api/uploadFields.ts, apps/web/src/config/env.ts, apps/web/.env.template, apps/web/src/interfaces/UploadReport.ts

- [x] 1.1 Create `src/interfaces/UploadReport.ts` (re-export `UploadReport` from the schema) and `src/api/uploadReports.ts` with `getUploadReports(country)` (design D1).
- [x] 1.2 In `config/env.ts`, replace `GET_FIELDS_URL` (`env.ts:21-24`) with `GET_REPORTS_URL` (D5). In `.env.template`, replace `NEXT_PUBLIC_GET_FIELDS_URL=` with `NEXT_PUBLIC_GET_REPORTS_URL=`. Delete `src/api/uploadFields.ts`.

## 2. Flow state

Files: apps/web/src/context/DataContext.tsx

- [x] 2.1 Replace the fields fetch (`DataContext.tsx:704-731`) and its state (`:428-439`, `:290`) with the reports fetch and the derived values of design D1. Keep the clear-on-country-change and late-response rules as they are, and update `resetDataStoreForTests`.
- [x] 2.2 Add `selectedReportId` and `farmsReportId` to `KeptKey` and the context type (with comments). Add `setSelectedReportId` per D2: a no-op for the current id, and a bump of `uploadSourcesRevision` otherwise. Write the bump exactly as `setUploadSourcesRevision((revision) => revision + 1);` inside it (the mutant in 4.2 targets its first occurrence inside `setSelectedReportId`).
- [x] 2.3 In `resetAnalysis` (`:455-470`), set both new keys to `null`. Expose everything in the memoized value (`:825-826` area).

## 3. Hooks

Files: apps/web/src/hooks/useUploadReports.ts, apps/web/src/hooks/useFarmsReport.ts

- [x] 3.1 Create `useUploadReports()` and `useFarmsReport()` (design D4), each in its own file.

## 4. Tests

Files: apps/web/src/context/DataContext.test.tsx, apps/web/src/test/renderWithData.tsx, apps/web/src/components/page/uploadData/useUploadSources.test.tsx

- [x] 4.1 `src/test/renderWithData.tsx`: add the new keys to the default context (`uploadReports: null`, `uploadReportsError: false`, `selectedReportId: null`, `setSelectedReportId: vi.fn()`, `farmsReportId: null`, `setFarmsReportId: vi.fn()`). `DataContext.test.tsx` and `useUploadSources.test.tsx`: switch the `@/api/uploadFields` mock to `@/api/uploadReports`, wrapping each fields fixture in a one-report list (`builtin: true`). Their existing assertions are **regression guards** of the fetch rules (country change, late response, failure, no refetch on language).
- [x] 4.2 `DataContext.test.tsx`, new **fix tripwires**, one per scenario of "The web keeps the chosen report" that the context alone can show:
  - the default is the built-in report (`uploadFields` is EUDR's);
  - choosing `organico` makes `uploadFields` its fields and bumps `uploadSourcesRevision` once;
  - a choice the new country doesn't have falls back to the built-in;
  - `resetAnalysis` clears both ids.

  Mutant for the bump: `--file src/context/DataContext.tsx --find 'setUploadSourcesRevision((revision) => revision + 1);' --replace ';'`. It hits the first occurrence; place `setSelectedReportId` above `setUploadSources` so that is the one hit, or have the coder confirm with the mutant run that the bump test turns red. Done when `pnpm exec tsc --noEmit`, `pnpm run lint`, `pnpm test` and `pnpm run build` pass.

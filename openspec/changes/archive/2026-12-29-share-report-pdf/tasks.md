Depends on `report-shared-usage-event`: it must be applied first, so `schema.d.ts` allows `type: "report_shared"`. Groups 1 and 2 write disjoint files. Group 3 tests both. Tripwires run with `node "${INVENTURES_PIPELINE_HOME:-$HOME/.inventures-pipeline}/current/runtime/falsify.mjs"`, with paths relative to the repo root.

## 1. The share hook
Files: apps/web/src/hooks/useReportShare.tsx, apps/web/src/hooks/useReportShare.test.tsx, apps/web/src/hooks/useReportDownload.tsx, apps/web/src/locales/es/common.json, apps/web/src/locales/en/common.json

- [x] 1.1 Export `COMPLETE_REPORT_FILE_NAME` from `useReportDownload.tsx` (no other change there).
- [x] 1.2 Create `useReportShare({ enabled, onShared })` as design D1 describes. Statuses are `off | preparing | ready`. Guard with `typeof navigator.share === "function" && typeof navigator.canShare === "function"`. Build the file as `new File([blob], COMPLETE_REPORT_FILE_NAME, { type: "application/pdf" })` and gate on `navigator.canShare({ files: [file] })`. Use an `active` flag on cleanup. Preparation errors: worker terminated → `off`; `MapLayerChangedError` → `invalidateAnalysis()`; others → `off`. In `share()`, call `navigator.share({ files: [file] })` synchronously, with no `await` before it. On resolve, send `type: "report_shared"`, outcome `ok` and `farms: selectedFarms.length`, then call `onShared()`. On reject, ignore `error?.name === "AbortError"`; anything else gets the snackbar `common:snackbarAlerts:errorSharingReport` and outcome `error`.
- [x] 1.3 Add `snackbarAlerts.errorSharingReport` to both `common.json` files: "No se pudo compartir el reporte" / "The report couldn't be shared".
- [x] 1.4 **Tests (fix tripwires)** in `useReportShare.test.tsx`, using `renderHook` with `DataContext` (`makeDataContext`), `ReportContext` (a `getCompleteReport` resolving a `Blob`) and `SnackbarContext` providers. Mock `@/api/usageEvents`, never `fetch`. Stub `navigator.share`/`canShare` with `Object.defineProperty(navigator, …, { configurable: true })` and restore them after each test. Cases:
  - (a) enabled, `canShare` true → `preparing` then `ready`, and `canShare` received one `File` named `monbo-report.pdf` with type `application/pdf`. Mutant: `--file apps/web/src/hooks/useReportShare.tsx --find '{ type: "application/pdf" }' --replace '{ type: "application/octet-stream" }' --test apps/web/src/hooks/useReportShare.test.tsx --expect red`.
  - (b) `canShare` false → `off`. Mutant: `--find 'navigator.canShare({ files: [file] })' --replace 'true'` on the same file and test, `--expect red`.
  - (c) no `navigator.share` → `off`, and `getCompleteReport` is never called. Also `enabled: false` → `off`, never called.
  - (d) `share()` calls `navigator.share` before it returns (assert right after the call, without awaiting). After the resolve, `sendUsageEvent` received `{ type: "report_shared", outcome: "ok", farms: <n> }` with the country, and `onShared` was called. Mutant: `--find 'type: "report_shared"' --replace 'type: "report_downloaded"'`, `--expect red`.
  - (e) rejection with `new DOMException("x", "AbortError")` → no snackbar, no event, no `onShared`. Mutant: `--find 'error?.name === "AbortError"' --replace 'error?.name === "AbortErrorX"'`, `--expect red`.
  - (f) rejection with `new Error("x")` → snackbar "No se pudo compartir el reporte" (es test i18n) and an `outcome: "error"` event.
  - (g) `getCompleteReport` rejecting with `MapLayerChangedError` → `invalidateAnalysis` called and `off`. Rejecting with `ReportPdfWorkerTerminatedError` → `off`, no snackbar.

## 2. "Compartir" in the "Formato" modal
Files: apps/web/src/components/page/reportGeneration/DownloadFormatModal.tsx, apps/web/src/locales/es/reportGeneration.json, apps/web/src/locales/en/reportGeneration.json

- [x] 2.1 Add `downloadFormatModal.share` ("Compartir" / "Share") and `downloadFormatModal.preparing` ("Preparando…" / "Preparing…") to both locales.
- [x] 2.2 In `DownloadFormatModal`, add `const touch = useTouchScreen();` and `const shareEnabled = isOpen && touch && (option === "single" || option === "combined");`, then call `useReportShare({ enabled: shareEnabled, onShared: handleClose })`. `actions` becomes, before the existing contained "Descargar": a text `Button` with `startIcon={<IosShareRoundedIcon />}`, rendered only when `status !== "off"`, disabled when `status === "preparing"` or `isDownloading`, labelled `preparing` or `share`, with `onClick={share}`. Keep it outside the radiogroup. Don't write any `outline` and don't add a second contained button.

## 3. Modal tests
Files: apps/web/src/components/page/reportGeneration/DownloadFormatModal.test.tsx

- [x] 3.1 Mock `@/hooks/useReportShare` (`vi.mock`) to return `{ status: "off", share: vi.fn() }` by default, so the existing tests keep passing unchanged.
- [x] 3.2 **Tests (fix tripwires)**, with `stubViewportWidth(375, { touch: true })` from `src/test/viewport.ts` where a touch screen is needed:
  - (a) touch, 3 farms, "Un PDF con todo" chosen → the hook receives `enabled: true`. With status `ready`, "Compartir" shows beside "Descargar", and clicking it calls `share`.
  - (b) no touch (`stubViewportWidth(1280)`) → the hook receives `enabled: false`. Mutant: `--file apps/web/src/components/page/reportGeneration/DownloadFormatModal.tsx --find 'const shareEnabled = isOpen && touch &&' --replace 'const shareEnabled = isOpen &&' --test apps/web/src/components/page/reportGeneration/DownloadFormatModal.test.tsx --expect red`.
  - (c) touch with "Un PDF por polígono" chosen, with a large report, and with "GeoJSON" chosen → `enabled: false` each time. Mutant: `--find '(option === "single" || option === "combined")' --replace 'option !== "geojson"'`, same file and test, `--expect red`.
  - (d) status `preparing` → a disabled button reads "Preparando…". Status `off` → no "Compartir".
- [ ] 3.3 Run from `apps/web`: `pnpm exec vitest run src/hooks/useReportShare.test.tsx src/hooks/useReportDownload.test.tsx src/components/page/reportGeneration src/locales/locales.test.ts src/config/focusRing.test.tsx`, `pnpm exec tsc --noEmit` and `pnpm run lint`. All green.
- [ ] 3.4 Manual check (can't be automated: jsdom has no share sheet or user activation). On an iPhone (Safari) and an Android phone (Chrome) against the PR's preview or local network: open the report, the "Formato" modal, "Compartir" → the share sheet lists `monbo-report.pdf`. Cancel → nothing. Share to an app → the modal closes. Record it in the PR's manual steps.

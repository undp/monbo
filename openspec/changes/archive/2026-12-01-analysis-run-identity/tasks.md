Groups 1, 2 and 3 write disjoint files. Run every test from `apps/web` with
`pnpm exec vitest run <path>`. Mutants run with `falsify.mjs` on the post-change tree; every
tripwire here pins new behaviour, so it is also red on the pre-change tree (the symbol does not
exist yet).

## 1. UUID helper and the run

Files: apps/web/src/utils/randomUuid.ts, apps/web/src/utils/randomUuid.test.ts, apps/web/src/utils/usageSession.ts, apps/web/src/utils/analysisRun.ts, apps/web/src/utils/analysisRun.test.ts, apps/web/src/test/factories.ts

- [x] 1.1 Move `randomUuid` from `utils/usageSession.ts` (with its insecure-context fallback and
  comment) to new `utils/randomUuid.ts`, exported; `usageSession.ts` imports it. No behaviour
  change.
- [x] 1.2 Test `utils/randomUuid.test.ts`: returns a version-4 UUID
  (`/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/`) both with
  `crypto.randomUUID` and with it removed (restore it after, as `usageSession.test.ts:70-77` does);
  two calls differ. Fix tripwire, mutant:
  `--file apps/web/src/utils/randomUuid.ts --find "bytes[6] = (bytes[6] & 0x0f) | 0x40;" --replace ""`.
- [x] 1.3 New `utils/analysisRun.ts`: `export interface AnalysisRun { id: string; analyzedAt: string }`
  and `export const newAnalysisRun = (now: Date = new Date()): AnalysisRun => ({ id: randomUuid(), analyzedAt: now.toISOString() })`,
  with a one-line comment that the run lives only in the browser.
- [x] 1.4 Test `utils/analysisRun.test.ts`: `newAnalysisRun(new Date("2026-12-01T19:32:00Z"))` has
  `analyzedAt` `"2026-12-01T19:32:00.000Z"` and a v4 `id`; two runs have different ids. Fix
  tripwire, mutant:
  `--file apps/web/src/utils/analysisRun.ts --find "id: randomUuid()" --replace "id: \"00000000-0000-4000-8000-000000000000\""`.
- [x] 1.5 `test/factories.ts`: `makeAnalysisRun(overrides?)` with a fixed id
  (`"3f0c2a7e-1b2d-4c3e-8f4a-5b6c7d8e9f01"`) and `analyzedAt` `"2026-12-01T19:32:00.000Z"`.

## 2. The run in the flow state

Files: apps/web/src/context/DataContext.tsx, apps/web/src/context/DataContext.test.tsx, apps/web/src/test/renderWithData.tsx, apps/web/src/components/page/territorialAnalysis/TerritorialAnalysisLayersPageContent.tsx, apps/web/src/components/page/territorialAnalysis/TerritorialAnalysisLayersPageContent.test.tsx

- [x] 2.1 `DataContext.tsx`: add `analysisRun: AnalysisRun | null` and
  `setAnalysisRun: Dispatch<SetStateAction<AnalysisRun | null>>` to `DataContextValue` (doc
  comment: the run of `territorialAnalysisResults`, set and dropped with them), to the default
  context, to `KeptKey`, as `useKeptState("analysisRun", null)`, and to the provider's value and its
  `useMemo` deps. In `invalidateAnalysis` and `resetAnalysis`, add `setAnalysisRun(null);` on the
  line right after `setTerritorialAnalysisResults(null);` (and add it to their deps).
- [x] 2.2 `test/renderWithData.tsx`: `makeDataContext` defaults `analysisRun: null`,
  `setAnalysisRun: vi.fn()`.
- [x] 2.3 Test `DataContext.test.tsx`: after setting a run and results, `invalidateAnalysis()`
  leaves `analysisRun` null; `resetAnalysis()` too. Fix tripwires, mutants (two runs):
  `--file apps/web/src/context/DataContext.tsx --find $'setAnalysisRun(null);\n    setReportGenerationParams(initialReportGenerationParams);\n    setAnalysisOutdated(true);' --replace $'setReportGenerationParams(initialReportGenerationParams);\n    setAnalysisOutdated(true);'`
  and
  `--file apps/web/src/context/DataContext.tsx --find $'setAnalysisRun(null);\n    setAnalysisOutdated(false);' --replace $'setAnalysisOutdated(false);'`.
  Also: the run survives a provider remount (language switch), as the kept results do.
- [x] 2.4 `TerritorialAnalysisLayersPageContent.tsx`: right after
  `setTerritorialAnalysisResults(response);` (after the `isCurrent()` check), call
  `setAnalysisRun(newAnalysisRun());`.
- [x] 2.5 Test `TerritorialAnalysisLayersPageContent.test.tsx` (mocks `@/api/layerAnalysis` as
  today; freeze time with `vi.useFakeTimers({ toFake: ["Date"] })` + `vi.setSystemTime`): a
  successful analysis calls `setAnalysisRun` once with a v4 id and the frozen instant; two
  analyses give two different ids; a rejected `analyzeLayers` never calls `setAnalysisRun`; a
  superseded (not current) response never calls it. Fix tripwire, mutant:
  `--file apps/web/src/components/page/territorialAnalysis/TerritorialAnalysisLayersPageContent.tsx --find "setAnalysisRun(newAnalysisRun());" --replace ""`.

## 3. The run in the report and the worker

Files: apps/web/src/context/ReportContext.tsx, apps/web/src/context/ReportContext.test.tsx, apps/web/src/workers/reportPdfProtocol.ts, apps/web/src/workers/reportPdf.worker.tsx, apps/web/src/workers/reportPdf.worker.test.tsx, apps/web/src/utils/report.tsx, apps/web/src/utils/report.test.tsx, apps/web/src/workers/reportPdfClient.test.ts

- [x] 3.1 `reportPdfProtocol.ts`: `run: AnalysisRun` in `ReportPdfRequest` and in `ZipCommand`
  `start` (doc comment: the analysis run every PDF prints).
- [x] 3.2 `ReportContext.tsx`: read `analysisRun` from `DataContext`; `selection` is `null` when it
  is `null`; `Selection` gets `run: AnalysisRun`, set as `run: analysisRun,` in the selection
  object; add the line `analysisRun.id, // a PDF prints its run` to the `key` array (not to
  `imagesKey`); pass `run: s.run` in the three worker calls (`render`, `renderFirstFarm`,
  `startZip`); add `analysisRun` to the memo deps.
- [x] 3.3 `reportPdf.worker.tsx`: carry `run` into `renderDocument` (`run: params.run,` on
  `<ReportDocument>`), into `ZipJob`, and into both ZIPs through one helper
  `const zipComment = (run: AnalysisRun) => \`Monbo analysis ${run.id}\`;` used as
  `comment: zipComment(...)` in both `generateAsync` calls (keep `compression: "STORE"` on the large
  one).
- [x] 3.4 `utils/report.tsx`: `ReportDocument` takes a required `run: AnalysisRun` prop (doc
  comment: printed by `report-traceability`; unused here); `utils/report.test.tsx`'s
  `renderReport` passes `run: makeAnalysisRun()`; any other fixture that builds a
  `ReportPdfRequest` or `ZipCommand` (`reportPdfClient.test.ts`) gets `run` too.
- [x] 3.5 Test `ReportContext.test.tsx`: with `analysisRun` in the data context, the preview, the
  complete report and the separated reports' render requests all carry the same `run`; the large
  ZIP's `startZip` carries it; replacing the run with another (new analysis, same farms and
  layers) renders the complete report again with the new run instead of reusing the cached blob;
  without a run, nothing is rendered. Fix tripwires, mutants:
  `--file apps/web/src/context/ReportContext.tsx --find "run: analysisRun," --replace "run: { ...analysisRun, id: \"\" },"`
  and
  `--file apps/web/src/context/ReportContext.tsx --find "analysisRun.id, // a PDF prints its run" --replace "// a PDF prints its run"`.
- [x] 3.6 Test `reportPdf.worker.test.tsx`: a `complete` and a `perFarm` request pass the request's
  `run` to every `ReportDocument` (`documentProps(n).run`); the `perFarm` ZIP and the large ZIP
  (start/add/finish) read back with `JSZip.loadAsync(blob)` have `comment`
  `"Monbo analysis <id>"`. Fix tripwires, mutants:
  `--file apps/web/src/workers/reportPdf.worker.tsx --find "\`Monbo analysis \${run.id}\`" --replace "\`Monbo analysis\`"`
  and
  `--file apps/web/src/workers/reportPdf.worker.tsx --find "run: params.run," --replace ""`.
- [ ] 3.7 Keep green: `usageSession.test.ts` (regression guard for 1.1, unchanged), and the whole
  web suite, `pnpm exec tsc --noEmit` and `pnpm run lint` from `apps/web`.

Not to do: print anything on the PDF (next change); touch the GeoJSON/Excel exports; rename any
download; send the run to the API or to `/events`.

Requires `report-summary-page` applied (both edit `ReportContext.tsx` and its test). Group 1 is
disjoint from group 3; group 2 shares `ReportContext.tsx` with nothing else of this change after
group 1. FT = fix tripwire (observe red before the fix), RG = regression guard (falsify on the
post-change tree with
`node "${INVENTURES_PIPELINE_HOME:-$HOME/.inventures-pipeline}/current/runtime/falsify.mjs" --file <f> --find <a> --replace <b> --test <t>`).
Tests mock `@/utils/layerImages`, `@/workers/reportPdfClient` and `@/api/*` (never `fetch`), as
`ReportPageContent.test.tsx:19-31` does. Run from `apps/web` with `pnpm exec vitest run <path>`.

## 1. Image progress

Files: apps/web/src/utils/layerImages.ts, apps/web/src/utils/layerImages.test.ts

- [x] 1.1 FT, test first in `utils/layerImages.test.ts` ("fetchLayerImages" block, with `@/api/layerAnalysis` mocked as the file already does): with 2 farms × 2 layers that have results, `onProgress` is called with `(0, 4)` first and ends with `(4, 4)`, one call per image; without `onProgress` nothing changes. Red pre-change.
- [x] 1.2 Add the optional `onProgress` parameter to `fetchLayerImages` (design D2), with exactly `onProgress?.(++done, payloads.length);` in each payload's `.then`. Green. Mutant: `--file apps/web/src/utils/layerImages.ts --find "onProgress?.(++done, payloads.length);" --replace "onProgress?.(done, payloads.length);" --test apps/web/src/utils/layerImages.test.ts` → red.

## 2. The context exposes the preview's progress

Files: apps/web/src/context/ReportContext.tsx, apps/web/src/context/ReportContext.test.tsx

- [x] 2.1 FT, test first in `ReportContext.test.tsx`: after `requestPreview`, with `fetchLayerImages` mocked to call its `onProgress` with `(3, 10)` and stay pending, `previewProgress` is `{ done: 3, total: 10 }`; once the render resolves it is `null`; a large report's preview never sets it; a second request while images are cached (same `imagesKey`) leaves it `null`. Red pre-change.
- [x] 2.2 Implement design D2 in `ReportContext.tsx` (the preview effect passes exactly `(done, total) => setPreviewProgress({ key: selection.key, done, total })`; expose `previewProgress` only for the requested key while loading and with `total > 0`; add it to the context default as `null`). Green. Mutant: `--file apps/web/src/context/ReportContext.tsx --find "(done, total) => setPreviewProgress({ key: selection.key, done, total })" --replace "(done, total) => undefined" --test apps/web/src/context/ReportContext.test.tsx` → red.
- [x] 2.3 RG: every existing `ReportContext.test.tsx` case stays green (the context still renders only on `requestPreview`; `:162` "fetches and renders nothing" is kept).

## 3. Preview on entry and the footer

Files: apps/web/src/hooks/useAutoReportPreview.ts, apps/web/src/components/page/reportGeneration/ReportPreviewPanel.tsx, apps/web/src/components/page/reportGeneration/ReportActions.tsx, apps/web/src/components/page/reportGeneration/ReportPageContent.test.tsx, apps/web/src/locales/es/reportGeneration.json, apps/web/src/locales/en/reportGeneration.json

- [x] 3.1 FT, test first in `ReportPageContent.test.tsx`: rewrite "renders the preview only when asked, and marks it stale after a change" (`:289-325`) as "renders the preview on entry, once, and marks it stale after a change": on render, without any click, `client.render` is called once with `kind: "complete"` and `showLinks: false`, and `sendUsageEvent` once with `{ type: "report_requested", outcome: "ok", farms: 2 }`; unticking a layer shows the stale notice and calls neither again. Add "waits for a polygon and a layer, then renders": entering with no polygon ticked renders nothing and sends nothing; ticking one renders once. Red pre-change.
- [x] 3.2 Create `hooks/useAutoReportPreview.ts` exactly as design D1 and call it from `ReportPreviewPanel`. Green. Mutants (each `--test apps/web/src/components/page/reportGeneration/ReportPageContent.test.tsx`): `--file apps/web/src/hooks/useAutoReportPreview.ts --find "    request();" --replace "    // request();"` → the entry test red; `--find "if (asked.current || " --replace "if ("` → the "once" assertion red; `--find "|| missing ||" --replace "||"` → the "waits" test red.
- [x] 3.3 FT, test first: rewrite "fills the preview button until the preview is current, then the download" (`:248-267`) as "keeps the download filled at the right in every state": while rendering, when shown and when stale, the contained button is "Descargar reporte" and on, the outlined one is "Actualizar vista previa" (off while rendering, off with "La vista previa está al día." once shown, on when stale); no "Generar vista previa" anywhere. Update "puts the preview and the download in the step footer" (`:231-247`) and "turns the preview button off, and says why, without polygons" (`:273-287`) to the new labels. Red pre-change.
- [x] 3.4 Apply design D3 in `ReportActions.tsx` (exactly `primary={download}` and `secondary={preview}`; always `actions.updatePreview`), remove `actions.generatePreview` from es and en. Green. Mutant: `--file apps/web/src/components/page/reportGeneration/ReportActions.tsx --find "primary={download}" --replace "primary={preview}" --test apps/web/src/components/page/reportGeneration/ReportPageContent.test.tsx` → red.
- [x] 3.5 FT, test first: while `fetchLayerImages`' mock reports `(3, 10)` and stays pending, the panel shows a `progressbar` with `aria-valuenow` 30 and "Preparando los mapas: 3 de 10"; once images resolve and the render is pending, "Generando la vista previa…"; with an empty choice the empty state reads the D4 texts. Red pre-change. Then implement the panel per design D2/D4 and the keys `preview.imagesProgress`, `preview.emptyTitle`, `preview.emptyDescription` (es and en). Green. Mutant: `--file apps/web/src/locales/es/reportGeneration.json --find "Preparando los mapas: {{done}} de {{total}}" --replace "Preparando los mapas" --test apps/web/src/components/page/reportGeneration/ReportPageContent.test.tsx` → red.
- [ ] 3.6 From `apps/web`: `pnpm exec vitest run`, `pnpm exec tsc --noEmit`, `pnpm run lint` pass, including `config/typeScale.test.ts` and `locales/locales.test.ts`.

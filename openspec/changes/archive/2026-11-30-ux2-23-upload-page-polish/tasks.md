Groups 1 to 4 are mutually disjoint in files; group 3 uses `unionBounds` from group 2. Mutant
commands run from the repository root with
`node "${INVENTURES_PIPELINE_HOME:-$HOME/.inventures-pipeline}/current/runtime/falsify.mjs"`; each
`--find` literal is the code design.md prescribes. If the final code spells it differently, use
the equivalent single-site edit and record it in your report. Tests are written first; a fix
tripwire is observed red against the tree before its fix. New text sizes use only `FONT_SIZE`
values (`config/typeScale.ts`).

## 1. A plain ID and a plain drawing area

Files: apps/web/src/components/page/uploadData/FarmRowsTable.tsx, apps/web/src/components/page/uploadData/FarmRowsTable.test.tsx, apps/web/src/components/page/uploadData/DrawArea.tsx

- [x] 1.1 `FarmRowsTable.test.tsx`, fix tripwire (red pre-change: `rgb(13, 100, 160)`): the ID
      "F01"'s computed `color` is `rgb(11, 37, 69)`. Mutant:
      `--file apps/web/src/components/page/uploadData/FarmRowsTable.tsx --find 'sx={{ ...FLOW_TABLE_ID, color: FLOW_COLORS.ink }}' --replace 'sx={FLOW_TABLE_ID}' --test apps/web/src/components/page/uploadData/FarmRowsTable.test.tsx`.
- [x] 1.2 `FarmRowsTable.tsx`: Decision 1. `DrawArea.tsx`: Decision 3.
- [x] 1.3 `DrawArea.tsx`'s look is checked in task 3.1 d (its test renders the upload step).

## 2. Bounds of several farms

Files: apps/web/src/utils/drawing.ts, apps/web/src/utils/drawing.test.ts

- [x] 2.1 `drawing.test.ts`, fix tripwire (red pre-change: no function): `unionBounds([])` and
      `unionBounds([null])` are null; two boxes give their union; a null among them is ignored.
      Mutant:
      `--file apps/web/src/utils/drawing.ts --find 'east: Math.max(...real.map((b) => b.east)),' --replace 'east: Math.min(...real.map((b) => b.east)),' --test apps/web/src/utils/drawing.test.ts`.
- [x] 2.2 `drawing.ts`: `unionBounds` (Decision 2).

## 3. The drawing map starts on the listed farms

Files: apps/web/src/components/page/uploadData/manualFarm/ManualFarmModal.tsx, apps/web/src/components/page/uploadData/manualFarm/ManualFarmModal.test.tsx, apps/web/src/components/page/uploadData/manualFarm/DrawingMap.tsx, apps/web/src/components/page/uploadData/FarmsUploadStep.tsx, apps/web/src/components/page/uploadData/FarmsUploadStep.test.tsx

- [x] 3.1 Tests:
      a) `ManualFarmModal.test.tsx`, fix tripwire (red pre-change: the country's box, no
         references): with `referenceRows` of two GeoJSON polygons and one WKT row, the mocked
         map gets `initialBounds` equal to the union of the two polygons' `drawingBounds` and
         `references` of length 2. Mutant:
         `--file apps/web/src/components/page/uploadData/manualFarm/ManualFarmModal.tsx --find 'unionBounds(references.map(' --replace 'unionBounds([].map(' --test apps/web/src/components/page/uploadData/manualFarm/ManualFarmModal.test.tsx`.
      b) regression guard: "opens the map on the selected country" (`:114-117`) stays green with no
         `referenceRows`; editing a listed farm with references still opens on that farm. Mutant:
         `--file apps/web/src/components/page/uploadData/manualFarm/ManualFarmModal.tsx --find '?? getCountryBounds(country)' --replace '?? null' --test apps/web/src/components/page/uploadData/manualFarm/ManualFarmModal.test.tsx`.
      c) `FarmsUploadStep.test.tsx`: make the `ManualFarmModal` mock record its props. Fix
         tripwire (red pre-change: no prop): with an Excel source of 3 rows and a manual source
         being edited, the modal gets the 3 Excel rows as `referenceRows` and not the edited one.
         Mutant:
         `--file apps/web/src/components/page/uploadData/FarmsUploadStep.tsx --find 'referenceRows={referenceRowsFor(sources, manualFarm.editing?.key)}' --replace 'referenceRows={[]}' --test apps/web/src/components/page/uploadData/FarmsUploadStep.test.tsx`.
      d) `FarmsUploadStep.test.tsx`, fix tripwire (red pre-change: the photo): with the drawing
         method chosen, no stylesheet rule that matches the drawing area's button contains
         `aerial-river-rainforest.jpg` (read the rules as `MapView.test.tsx:200-209` does). Mutant:
         `--file apps/web/src/components/page/uploadData/DrawArea.tsx --find 'backgroundColor: FLOW_COLORS.blue25,' --replace 'background: `url(${FOREST_IMAGE}) center / cover`,' --test apps/web/src/components/page/uploadData/FarmsUploadStep.test.tsx`
         (re-add the `FOREST_IMAGE` import in the mutant if the coder removed it, and record it).
- [x] 3.2 Decision 2 in `ManualFarmModal.tsx`, `FarmsUploadStep.tsx` (a local
      `referenceRowsFor`) and `DrawingMap.tsx` (the `references` prop and their overlays). The
      overlays are not unit-testable (Google Maps is mocked out of jsdom): check by reading that
      they are created with `clickable: false` and are removed on unmount, and confirm in 5.1.

## 4. Stage 2's empty upload subtitle

Files: apps/web/src/components/page/territorialAnalysis/TerritorialAnalysisUploadDataPageContent.tsx, apps/web/src/components/page/territorialAnalysis/TerritorialAnalysisUploadDataPageContent.test.tsx, apps/web/src/locales/es/territorialAnalysis.json, apps/web/src/locales/en/territorialAnalysis.json

- [x] 4.1 Add `uploadDataPage.uploadSubtitleEmpty` to both locales (Decision 4).
- [x] 4.2 `TerritorialAnalysisUploadDataPageContent.test.tsx`:
      a) fix tripwire (red pre-change: stage 1's subtitle): the direct-entry case (`:51-58`) also
         finds "Sube polígonos ya validados para cruzarlos con capas.". Mutant:
         `--file apps/web/src/components/page/territorialAnalysis/TerritorialAnalysisUploadDataPageContent.tsx --find 'farmsData ? "territorialAnalysis:uploadDataPage:uploadSubtitle" : "territorialAnalysis:uploadDataPage:uploadSubtitleEmpty"' --replace '"territorialAnalysis:uploadDataPage:uploadSubtitle"' --test apps/web/src/components/page/territorialAnalysis/TerritorialAnalysisUploadDataPageContent.test.tsx`.
      b) regression guard: with farms loaded the page shows "Súbelos como prefieras. …". Mutant:
         `--file apps/web/src/components/page/territorialAnalysis/TerritorialAnalysisUploadDataPageContent.tsx --find 'farmsData ? "territorialAnalysis:uploadDataPage:uploadSubtitle"' --replace 'false ? "territorialAnalysis:uploadDataPage:uploadSubtitle"' --test apps/web/src/components/page/territorialAnalysis/TerritorialAnalysisUploadDataPageContent.test.tsx`.
- [x] 4.3 Decision 4.

## 5. Manual check (handed to the orchestrator)

Files: (none expected)

- [ ] 5.1 With `pnpm dev` and a real Maps key: upload the example Excel (GeoJSON rows), open the
      drawing modal: it is framed on the listed farms, which show as thin outlines; clicking inside
      one adds a vertex. The drawing area has no photo. It records the result in the PR. The coder
      ticks this once the hand-off is in its report.

## 6. Check

- [ ] 6.1 From `apps/web`: `pnpm exec tsc --noEmit`, `pnpm run lint` and `pnpm test` pass.
- [x] 6.2 `openspec validate ux2-23-upload-page-polish --strict` passes.

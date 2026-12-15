All paths are under `apps/web/`, and the commands run from `apps/web`. Groups 1–3 are disjoint. Group 4 (the sample PDFs) runs last, after the whole batch is implemented.

## 1. Shared details

Files: apps/web/src/utils/layerDetails.ts

- [x] 1.1 Create `layerDetails.ts` per design Decision 1 (exact `.filter` and `datasetVersion` lines).

## 2. PDF and modal

Files: apps/web/src/utils/report/sections.tsx, apps/web/src/components/page/territorialAnalysis/MapsDetailsModal.tsx, apps/web/src/locales/es/territorialAnalysis.json, apps/web/src/locales/en/territorialAnalysis.json

- [x] 2.1 `sections.tsx`: `LayerResultRow`, the layers table and the scope page per design Decision 2 (the exact lines and substrings). Remove `SCOPE_ATTRIBUTES` and every `t("common:na")` of a layer field. Keep the farm-level ones (`:361` area, `:477-509` producer, country and crop, `:898` category threshold).
- [x] 2.2 `MapsDetailsModal.tsx` per design Decision 3. In both `territorialAnalysis.json`, delete `mapsInfoModal.contentDate` and `mapsInfoModal.publishDate`.

## 3. Tests

Files: apps/web/src/utils/layerDetails.test.ts, apps/web/src/components/page/territorialAnalysis/MapsDetailsModal.test.tsx, apps/web/src/utils/report.test.tsx, apps/web/src/utils/reportAcceptance.test.tsx

- [x] 3.1 **Fix tripwire** (`layerDetails.test.ts`, new):
  - in Spanish, a GFW with coverage, source, `pixelSize` 30, the period 2021–2023, `updateFrequency` "Anual", version "GFC-2023-v1.11" and no release date gives the seven keys in order, with "30 × 30 m", "2021–2023", "GFC-2023-v1.11" and "No informada por la fuente";
  - a frontier layer (no years, no dates, coverage "Colombia", source `"  "`, no frequency) gives exactly `["coverage", "resolution", "datasetVersion", "datasetReleaseDate"]`;
  - in English, `datasetReleaseDate` "2024-04-15" reads "15 Apr 2024".

  Red before 1.1 (the module doesn't exist).
  Mutant: `falsify.mjs --file apps/web/src/utils/layerDetails.ts --find '.filter((detail): detail is LayerDetail => detail.value !== null)' --replace '.filter((detail): detail is LayerDetail => true)' --test apps/web/src/utils/layerDetails.test.ts`
- [x] 3.2 **Regression guard** (`layerDetails.test.ts`): an unknown dataset version still gives the row "Versión del dataset" with "No informada por la fuente".
  Mutant: `--file apps/web/src/utils/layerDetails.ts --find 'value: map.datasetVersion ?? t("reportGeneration:traceability:notReported"),' --replace 'value: map.datasetVersion,'`
- [x] 3.3 **Fix tripwire** (`MapsDetailsModal.test.tsx`, a new case next to the existing ones; Spanish): for the frontier layer of 3.1 the dialog shows "Cobertura", "Resolución" with "30 × 30 m", and both dataset rows with "No informada por la fuente". It shows no "Fuente", "Referencias", "Consideraciones", "Fecha del contenido" or "N/D". A GFW with `datasetReleaseDate` "2024-04-15" shows "15 abr 2024". Red before 2.2.
  Mutant: `--file apps/web/src/components/page/territorialAnalysis/MapsDetailsModal.tsx --find '{selectedMap.references.length > 0 && (' --replace '{true && ('`
- [x] 3.4 `report.test.tsx`: remove `contentDate` from `runap`/`upra` (`:85-102`) and `publishDate` from the dataset tests (`:1481-1538`), keeping their assertions on the version and the release date.
- [x] 3.5 **Fix tripwire** (`report.test.tsx`, new in "the scope and limits pages"): the scope page of `upra` (no source, frequency, references or considerations) contains "Resolución 30 × 30 m", "Versión del dataset No informada por la fuente" and no "N/D", "Referencias", "Fuente" or "Período de cobertura". Red before 2.1.
  Mutant: `--file apps/web/src/utils/report/sections.tsx --find 'map.references.length > 0 &&' --replace 'true &&'`
- [x] 3.6 **Fix tripwire** (same describe): that scope page has no "Consideraciones", while GFW with considerations has them. Red before 2.1.
  Mutant: `--file apps/web/src/utils/report/sections.tsx --find '{map.considerations && (' --replace '{true && ('`
- [x] 3.7 **Fix tripwire** (`report.test.tsx`, "a layer's coverage period" `:1049-1081`): `gfw` keeps alias "GFW" with the period. The sheet matches `/Global Forest Watch \(GFW 2021–2023\) 2021–2023/`. `upra`'s sheet row is not followed by "N/D" (`not.toMatch(/\(UPRA\)\s*N\/D/)`). The methodology page shows "30 × 30 m" in the resolution column and no "N/D" for a layer field. Red before 2.1 and the batch's `layerLabel`.
  Mutants: `--file apps/web/src/utils/report/sections.tsx --find '{period && <Text style={styles.smallLightText}>{period}</Text>}' --replace '<Text style={styles.smallLightText}>{period ?? t("common:na")}</Text>'` and `--find 'map.source ?? MISSING' --replace 'map.source ?? t("common:na")'` (give `tmf` no source for the latter).
- [x] 3.8 **Fix tripwire** (`reportAcceptance.test.tsx`): aliases "GFW", "TMF" and "IDEAM" (`:61-63`). The expectations at `:265-280` become "Global Forest Watch (GFW 2021–2023) 2021–2023", "Tropical Moist Forest (TMF 2021–2023) 2021–2023" and "(IDEAM) Período de cobertura: no informado por la fuente". No other assertion changes. Red against the pre-batch tree (it printed "(GFW) 2021–2023").
  Mutant: `--file apps/web/src/utils/layerLabel.ts --find 'const shortName = alias && years ? `${alias} ${years}` : alias;' --replace 'const shortName = alias;' --test apps/web/src/utils/reportAcceptance.test.tsx`
- [ ] 3.9 Run the whole web suite: `pnpm exec tsc --noEmit`, `pnpm run lint`, `pnpm test` and `pnpm run build`. The tree is now final for the batch, so all must be green. From `apps/api`, `uv run pytest tests/regression` stays green (`test_acceptance.py` compares `regressionResults.json`, which is untouched).

## 4. Sample reports (orchestrator, in a browser)

Files: apps/web/public/files/examples/es/ejemplo-reporte.pdf, apps/web/public/files/examples/en/example-report.pdf

Not testable automatically beyond `sampleReports.test.ts`: it needs the running app and a browser, so manual verification is part of the task. Run it after every change of the batch is implemented.

- [x] 4.1 Follow `public/files/examples/README.md`, "Regenerating the sample report", for `es` and `en`:
  - API without the Maps key, on the Git-tracked layers (already cleaned by `layer-texts-migration`);
  - web with `NEXT_PUBLIC_MAX_REQUESTS_FOR_SATELLITE_BACKGROUND_AT_DEFORESTATION_IMAGE_GENERATION=1` and `NEXT_PUBLIC_DOWNLOAD_GEOJSON_URL="${SAMPLE_REPORTS_API_URL}/download-geojson"`;
  - Costa Rica, card 1's example, every layer, "Un PDF con todo".
- [x] 4.2 Check each sample:
  - the layer labels read "GFW 2021–2023", "TMF 2021–2023" and "MOCUPP 2021–2022", matching the period under them;
  - resolutions read "30 × 30 m" / "10 × 10 m";
  - no layer page prints "N/D", a content date or "2020-2023";
  - no farm map has a satellite photo.
- [x] 4.3 Run `SAMPLE_REPORTS_API_URL="$(gh variable get SAMPLE_REPORTS_API_URL -R undp/monbo)" pnpm exec vitest run src/components/page/landing/sampleReports.test.ts` from `apps/web`: green, not skipped.

## Must not

- Change a farm-level "N/D" (area, producer, crop, country).
- Regenerate `regressionResults.json` or `expected_results.json`, or change an acceptance case's meaning.
- Generate a sample with the satellite background or a `localhost` GeoJSON link.
- Touch the API or `docs/`.

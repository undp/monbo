All paths are under `apps/web/`, and the commands run from `apps/web`. The groups are disjoint, except group 4, which edits only tests and fixtures. `tsc` passes only once the later changes of the batch land; within this change, run the listed vitest files.

## 1. Label, period and resolution

Files: apps/web/src/utils/layerLabel.ts, apps/web/src/utils/layerCatalog.ts, apps/web/src/utils/layerTexts.ts, apps/web/src/utils/layerCategories.ts

- [x] 1.1 `layerCatalog.ts`: add `coverageYears` (design Decision 1, exact last line), and remove the `content` kind from `CoveragePeriod`, `coveragePeriod` (`:49-59`; `contentDate` leaves the `Pick`) and `coveragePeriodText`.
- [x] 1.2 `layerLabel.ts`: the new `LayerName` type and `layerLabel` body (Decision 1, exact `const shortName` line), and `resolutionText` replacing `shortResolution` (Decision 2, exact `return` line).
- [x] 1.3 `layerTexts.ts`: drop `resolution`, `contentDate` and `publishDate` from `LAYER_TEXT_KEYS` and `layerTextsOf`. `layerCategories.ts:90`: the `Pick` adds `periodStart` and `periodEnd`.

## 2. Map and selected layer

Files: apps/web/src/hooks/useSelectedMapName.tsx, apps/web/src/components/page/territorialAnalysis/MapView.tsx

- [x] 2.1 `useSelectedMapName.tsx`: the exact `alias:` line of design Decision 3; remove `contentDate`. `MapView.tsx`: remove `contentDate` (`:51`, `:279`).

## 3. Picker and methodology table

Files: apps/web/src/hooks/useIsClamped.ts, apps/web/src/components/page/territorialAnalysis/LayerCategoryPicker.tsx, apps/web/src/components/page/documentation/LayerTable.tsx

- [x] 3.1 Create `useIsClamped.ts` per design Decision 4 (exact `const measure` line).
- [x] 3.2 `LayerCategoryPicker.tsx`: the resolution tag from `resolutionText` (exact `const resolution` line), with `ResolutionTag` removed; the origin from the short label; `ClampedSource` with the tooltip only when clamped, `tabIndex={0}` when clamped, and no native `title`. Font sizes stay those of the type scale.
- [x] 3.3 `LayerTable.tsx`: the name, period and resolution cells of design Decision 3 (exact resolution `return` line).

## 4. Tests and fixtures

Files: apps/web/src/test/factories.ts, apps/web/src/utils/layerLabel.test.ts, apps/web/src/utils/layerCatalog.test.ts, apps/web/src/utils/layerCategories.test.ts, apps/web/src/hooks/useSelectedMapName.test.tsx, apps/web/src/components/page/territorialAnalysis/LayerCategoryPicker.test.tsx, apps/web/src/components/page/territorialAnalysis/LayerResultsTable.test.tsx, apps/web/src/components/page/documentation/MethodologyDocument.test.tsx

- [x] 4.1 `factories.ts`: drop `contentDate`, `publishDate` and `resolution` from `makeMap` (`:123`, `:131`, `:133`) and from `makeAdminLayer`'s attributes (`:250-268`). Leave `makeAdminLayer`'s alias as it is (`admin-layer-form-single-period` changes it). Remove the same keys from every remaining test fixture that `tsc` flags within this change's test files.
- [x] 4.2 **Fix tripwire** (`layerLabel.test.ts`): with alias "GFW" and the period 2021-01-01 to 2023-12-31, the full label is "Global Forest Watch (GFW 2021–2023)" and the short one "GFW 2021–2023"; 2023-01-01 to 2023-12-31 gives "GFW 2023"; only `periodStart` gives "GFW"; `{name: "TMF", alias: "TMF"}` with the period gives "TMF 2021–2023"; no alias gives "Global Forest Watch" with no years. Adapt the existing cases with `periodStart: null, periodEnd: null`. Red before 1.1/1.2.
  Mutant: `falsify.mjs --file apps/web/src/utils/layerCatalog.ts --find 'return start === end ? start : `${start}–${end}`;' --replace 'return null;' --test apps/web/src/utils/layerLabel.test.ts`
- [x] 4.3 **Fix tripwire** (`layerLabel.test.ts`, `resolutionText`): `(30, "es")` → "30 × 30 m", `(0.5, "es")` → "0,5 × 0,5 m", `(0.5, "en")` → "0.5 × 0.5 m", and `(0, "es")` / `(NaN, "es")` → null. Replace the `shortResolution` tests (`:31-48`). Red before 1.2.
  Mutant: `--file apps/web/src/utils/layerLabel.ts --find 'return `${size} × ${size} m`;' --replace 'return `${size} m`;'`
- [x] 4.4 **Fix tripwire** (`layerCatalog.test.ts`, replacing `:106-120`): a layer without years or dates is `{kind: "none"}`, and every form of `coveragePeriodText` is null, also when the object carries a stray `contentDate: "2026"` (passed with `as never`). Red before 1.1: it read "content".
  Mutant: `--file apps/web/src/utils/layerCatalog.ts --find '  if (map.baseline !== null || map.comparedAgainst !== null) return { kind: "unreported" };' --replace '  if (map.baseline !== null || map.comparedAgainst !== null || "contentDate" in map) return { kind: "unreported" };'`
- [x] 4.5 **Fix tripwire** (`LayerResultsTable.test.tsx`, new test): a GFW with alias "GFW" and the period 2021-01-01 to 2023-12-31 has the column header "GFW 2021–2023" (AT3). Red before 1.2.
  Mutant: `--file apps/web/src/utils/layerLabel.ts --find 'const shortName = alias && years ? `${alias} ${years}` : alias;' --replace 'const shortName = alias;'`
- [x] 4.6 **Fix tripwire** (`layerCategories.test.ts`, `categoryLayerName`): GFW with that period under the default category reads "Deforestación · GFW 2021–2023" in Spanish. Red before 1.2/1.3. Same mutant as 4.5, with `--test apps/web/src/utils/layerCategories.test.ts`.
- [x] 4.7 **Fix tripwire** (`useSelectedMapName.test.tsx`): drop `contentDate` from the fixtures (`:20`, `:47`, `:63`); with the selected map's alias "GFW" and the period 2021–2023, the hook's `alias` is "GFW 2021–2023". Red before 2.1.
  Mutant: `--file apps/web/src/hooks/useSelectedMapName.tsx --find 'alias: selectedMap ? layerLabel(selectedMap, "short") : "",' --replace 'alias: selectedMap?.alias ?? "",'`
- [x] 4.8 **Fix tripwire** (`LayerCategoryPicker.test.tsx`, replacing `:104-111`; drop `RESOLUTION` and `resolution` from the fixtures at `:8-20`): GFW (`pixelSize` 30) shows the badge "30 × 30 m" and TMF (`pixelSize` 10) "10 × 10 m"; hovering the badge shows no tooltip after 150 ms. Red before 3.2.
  Mutant: `--file apps/web/src/components/page/territorialAnalysis/LayerCategoryPicker.tsx --find 'const resolution = resolutionText(layer.pixelSize, i18n.language);' --replace 'const resolution = null;'`
- [x] 4.9 **Fix tripwire** (`LayerCategoryPicker.test.tsx`, new test): give TMF a source of 200 characters and GFW "Global Forest Watch y la Universidad de Maryland". Stub `HTMLElement.prototype` `scrollHeight` (80 when `textContent.length > 100`, else 20) and `clientHeight` (40) with `Object.defineProperty(..., { configurable: true })`, and restore them after. Hovering TMF's source shows a tooltip whose text is the whole source; hovering GFW's shows none after 150 ms. Red before 3.1/3.2.
  Mutant: `--file apps/web/src/hooks/useIsClamped.ts --find 'const measure = () => setClamped(element.scrollHeight > element.clientHeight + 1);' --replace 'const measure = () => setClamped(false);' --test apps/web/src/components/page/territorialAnalysis/LayerCategoryPicker.test.tsx`
- [x] 4.10 **Fix tripwire** (`MethodologyDocument.test.tsx`): the fixtures at `:63-71` lose `contentDate` and `resolution`, and GFW's alias becomes "GFW". In "shows each layer's coverage, source, period, resolution and update frequency" (`:330-346`), IDEAM's resolution cell is "30 × 30 m". GFW's name cell reads "Global Forest Watch" + "GFW 2021–2023" and its period cell exactly "2021–2023". The test at `:348-355` becomes "shows no period for a layer without years or dates": the "Cobertura 2024" period cell is "—". Red before 3.3.
  Mutant: `--file apps/web/src/components/page/documentation/LayerTable.tsx --find 'return { main: resolutionText(map.pixelSize, i18n.language) };' --replace 'return { main: null };'`
- [x] 4.11 Run `pnpm exec vitest run src/utils/layerLabel.test.ts src/utils/layerCatalog.test.ts src/utils/layerCategories.test.ts src/utils/layerTexts.test.ts src/hooks src/components/page/territorialAnalysis src/components/page/documentation src/config/typeScale.test.ts` and `pnpm run lint`. Running `pnpm exec tsc --noEmit` is expected to flag only `report/sections.tsx`, `MapsDetailsModal.tsx` and the admin files, which later changes fix.

## Must not

- Touch the API, `schema.d.ts`, `MapsDetailsModal.tsx`, `report/`, the admin or `docs/`.
- Add a `fontSize` outside the type scale.
- Use the i18n range key inside `layerLabel` (it has no `t`; the en dash is literal).

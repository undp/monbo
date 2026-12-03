Groups 1–4 write disjoint files, except that every group reads the helper of group 1. Paths are under
`apps/web/src/`. Mutants run with `node "${INVENTURES_PIPELINE_HOME:-$HOME/.inventures-pipeline}/current/runtime/falsify.mjs"`
on the post-change tree; a fix tripwire must also be observed red on the pre-change tree.

## 1. Coverage period helper and texts

Globs: apps/web/src/utils/layerCatalog.ts, apps/web/src/utils/layerCatalog.test.ts, apps/web/src/locales/es/common.json, apps/web/src/locales/en/common.json

- [x] 1.1 Add the `coveragePeriod` block (`title`, `range`, `from`, `until`, `unreported`, `labelled`,
      `unreportedLabelled`) to `locales/es/common.json` and `locales/en/common.json`, texts as in
      design D3. Done when `locales.test.ts` passes.
- [x] 1.2 In `utils/layerCatalog.ts`, replace `layerPeriod` / `LayerPeriod` with `CoveragePeriod`,
      `coveragePeriod` and `coveragePeriodText(period, t, form)` exactly as design D1–D2 (one year when
      start and end share it; `null` for `none`).
- [x] 1.3 Tests in `utils/layerCatalog.test.ts` (replace the `layerPeriod` block), with Spanish and
      English `t` from `src/test/i18n.ts`:
      - range "2021-01-01"/"2023-12-31" → "2021–2023" in `cell` and `standalone`, "Período de
        cobertura: 2021–2023" in `labelled`. **Fix tripwire.** Mutant: `--find 'if (start && end) return { kind: "range", start, end };' --replace 'if (start && end) return { kind: "range", start: String(map.baseline), end };'`
      - same year "2023-01-01"/"2023-12-31" → "2023". **Fix tripwire.** Mutant: `--find 'period.start === period.end' --replace 'false'`
        (the `coder` writes the same-year check with that exact expression).
      - only start → "Desde 2021" / "From 2021"; only end → "Hasta 2023" / "Until 2023". **Fix
        tripwire.** Mutant: `--find 'if (start) return { kind: "from", start };' --replace ''`
      - years 2020/2023 and both dates null → `unreported`: `cell` "No informado por la fuente",
        `standalone` and `labelled` "Período de cobertura: no informado por la fuente"; English "Coverage
        period: not reported by the source"; the text never contains "2020". **Fix tripwire.** Mutant:
        `--find 'return { kind: "unreported" };' --replace 'return { kind: "range", start: String(map.baseline), end: String(map.comparedAgainst) };'`
      - a malformed date ("2021") with years → `unreported`. **Fix tripwire.** Mutant: `--find '/^\d{4}-\d{2}-\d{2}$/.test(date)' --replace 'true'`
      - no years, no dates, `contentDate` "Actualizado en 2024" → "Actualizado en 2024" in every form;
        no years, no dates, no `contentDate` → `null`. **Regression guard.** Mutant: `--find 'return map.contentDate ? { kind: "content", text: map.contentDate } : { kind: "none" };' --replace 'return { kind: "unreported" };'`

## 2. Report

Globs: apps/web/src/utils/report/sections.tsx, apps/web/src/utils/report.test.tsx

- [x] 2.1 In `utils/report/sections.tsx`, delete the local `layerPeriod` (`:89-92`); the farm-sheet row
      (`:355`) prints `coveragePeriodText(coveragePeriod(layer.map), t, "standalone")`, the methodology
      layers table (`:806`) prints the `cell` form, both falling back to `t("common:na")` on `null`.
      Keep the rest of the file untouched (hot file, see design hazards).
- [x] 2.2 Add `"coveragePeriod"` to `SCOPE_ATTRIBUTES` right after `"resolution"`; its row label is
      `t("common:coveragePeriod.title")` and its value the `cell` form, "N/D" when `null` (design D4).
- [x] 2.3 Tests in `utils/report.test.tsx`:
      - a GFW layer with `periodStart` "2021-01-01" / `periodEnd` "2023-12-31": its farm-sheet row, its
        cell in the methodology layers table and its scope-page "Período de cobertura" row read
        "2021–2023", and no page contains "2020–2023". **Fix tripwire.** Mutant (in `layerCatalog.ts`):
        `--find 'if (start && end) return { kind: "range", start, end };' --replace 'if (start && end) return { kind: "range", start: String(map.baseline), end };'`
      - update `:316`: TMF without dates reads "Tropical Moist Forest (TMF) Período de cobertura: no
        informado por la fuente SIN DATO". **Fix tripwire.** Mutant (in `layerCatalog.ts`):
        `--find 'return { kind: "unreported" };' --replace 'return { kind: "range", start: String(map.baseline), end: String(map.comparedAgainst) };'`
      - the scope page of a layer without dates has the row "Período de cobertura No informado por la
        fuente". **Fix tripwire.** Mutant (in `sections.tsx`): `--find '  "coveragePeriod",' --replace ''`
      - the existing UPRA assertion (`:300`, non-temporal layer with `contentDate` "2023") stays green
        unchanged. **Regression guard**, covered by group 1's `contentDate` mutant.

## 3. Screens

Globs: apps/web/src/components/page/territorialAnalysis/LayerCategoryPicker.tsx, apps/web/src/components/page/territorialAnalysis/LayerCategoryPicker.test.tsx, apps/web/src/components/page/territorialAnalysis/MapView.tsx, apps/web/src/components/page/territorialAnalysis/MapView.test.tsx, apps/web/src/hooks/useSelectedMapName.tsx, apps/web/src/hooks/useSelectedMapName.test.tsx, apps/web/src/components/page/documentation/LayerTable.tsx, apps/web/src/components/page/documentation/MethodologyDocument.test.tsx, apps/web/src/locales/es/territorialAnalysis.json, apps/web/src/locales/en/territorialAnalysis.json

- [x] 3.1 `LayerCategoryPicker.tsx:192-195`: `const period = coveragePeriodText(coveragePeriod(layer), t, "standalone");`
      (rendered where the old period was, nothing when `null`).
- [x] 3.2 `useSelectedMapName.tsx`: also return `periodStart`, `periodEnd` and `contentDate` (null when
      no layer). `MapView.tsx:272-279`: keep the "has years" condition, print
      `coveragePeriodText(coveragePeriod(selected), t, "labelled")`. Remove `mapFooter` from
      `locales/{es,en}/territorialAnalysis.json`.
- [x] 3.3 `LayerTable.tsx:30`: main text is the `cell` form; the `contentDate` detail stays below it
      only when the main text is not the `contentDate` itself (design D1).
- [x] 3.4 Tests:
      - `LayerCategoryPicker.test.tsx`: a GFW card with dates reads "2021–2023"; an IDEAM card with
        years and no dates reads "Período de cobertura: no informado por la fuente" and not "2020 →
        2023". **Fix tripwire.** Mutant (in `LayerCategoryPicker.tsx`): `--find '"standalone"' --replace '"cell"'`
      - `MapView.test.tsx`: with GFW selected (dates set), the legend reads "Período de cobertura:
        2021–2023" and not "Línea base". **Fix tripwire.** Mutant (in `MapView.tsx`): `--find '"labelled"' --replace '"cell"'`
      - `useSelectedMapName.test.tsx`: the selected map's `periodStart` / `periodEnd` / `contentDate`
        are returned, `null` without maps. **Fix tripwire.** Mutant: `--find 'periodStart: selectedMap?.periodStart ?? null,' --replace ''`
      - `MethodologyDocument.test.tsx:290-294` and `:330-340`: GFW fixture gains the dates and reads
        "2021–2023Datos entre 2000 y 2023"; IDEAM (no dates) reads "No informado por la fuente".
        **Fix tripwire.** Mutant (in `layerCatalog.ts`): `--find 'return { kind: "unreported" };' --replace 'return { kind: "range", start: String(map.baseline), end: String(map.comparedAgainst) };'`
      - a non-temporal layer in `MethodologyDocument.test.tsx` shows its `contentDate` once, not twice.
        **Regression guard.** Mutant (in `LayerTable.tsx`): the `coder` names the guard expression and
        falsifies it by replacing it with `true`, reporting the exact pair.

## 4. Specs

Globs: openspec/changes/layer-coverage-period-label/specs/**

- [x] 4.1 Archive the change (`openspec archive layer-coverage-period-label`) so the delta specs of
      `report-generation`, `territorial-analysis` and `methodology-documentation` reach
      `openspec/specs/`. Done when `openspec validate --specs` passes.

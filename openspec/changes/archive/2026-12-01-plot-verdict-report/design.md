## Context

- One module classifies results: `classifyResult` turns a value and a category rule into `ok`,
  `flagged` or `unknown`, and `classifyFarmInCategory` combines a category's layers: any `flagged`
  → `flagged`; else any `unknown` (or none) → `unknown`; else `ok`
  (`apps/web/src/utils/layerResults.ts:60-73,135-139`). Its header says no other file may decide a
  class (`:7-9`).
- The report reads each layer through `layerResult(value, category, t, language)`
  (`apps/web/src/utils/layerCategories.ts:37-62`), which returns `resultClass`, the finding and the
  label; a layer without a known category is `unknown`.
- `FarmSheetPage` builds `results` per category and their classes, then prints "x de n categorías
  sin observaciones" and one card per category (`apps/web/src/utils/report/sections.tsx:371-569`).
- `MethodologyPage` prints the formula, the finding/threshold paragraphs and the categories and
  layers tables (`sections.tsx:689-817`), from `reportGeneration:methodology:*`.
- A category's `temporal` flag says whether its layers have a baseline and a comparison year
  (`openspec/specs/layer-categories/spec.md`, "Per-country category file"); the web factory sets it
  (`apps/web/src/test/factories.ts:167,196`).
- EUDR-1 added `periodStart` and `periodEnd` (ISO dates, nullable) to each layer
  (`apps/web/src/api/schema.d.ts:856-865`). EUDR-2 (undp/monbo#194, in progress, no PR on
  2026-12-01) will make the report print a layer's period from them, with an explicit "period not
  reported" text when missing.
- The report test renders the whole PDF to text per page and matches strings
  (`apps/web/src/utils/report.test.tsx:285-330`).

## Goals / Non-Goals

**Goals:**

- One verdict per farm, computed in the classification module, shown on the farm sheet.
- A verdict that never reads "no loss" when a temporal layer is missing data or its category is
  unknown.
- A fixed paragraph that leaves the risk conclusion to the operator.

**Non-Goals:** see the proposal (stage 2, exports, sub-pixel farms, production-date comparison).

## Decisions

1. **The verdict lives in `layerResults.ts`'s family, as a pure function in a new
   `apps/web/src/utils/plotVerdict.ts`**:

   ```ts
   export interface PlotVerdictLayer {
     map: Pick<MapData, "id" | "name" | "alias" | "periodStart" | "periodEnd">;
     category: Pick<LayerCategory, "temporal"> | null;
     resultClass: ResultClass;
   }
   export interface PlotVerdict {
     resultClass: ResultClass;          // ok | flagged | unknown
     layers: PlotVerdictLayer[];        // the layers the verdict read, in report order
   }
   /** null when the farm has no layer of a temporal category (nothing to judge). */
   export const plotVerdict = (layers: PlotVerdictLayer[]): PlotVerdict | null;
   ```

   It keeps the layers whose category is temporal **or unknown** (`category === null`) and combines
   their classes with `classifyFarmInCategory`. It returns `null` when no layer is kept.
   - A layer with an unknown category counts, as `unknown`: its category may have been the
     deforestation one disabled after the analysis, and a verdict must not read "no loss" over a
     layer it couldn't read. (A5, decided by the user at Puerta 1, 2026-12-01.)
   - Rejected: compute the verdict across every category. Non-temporal categories (protected areas,
     agricultural frontier) don't measure loss after 2020; "Sin pérdida detectada" over them would
     be false, and the issue scopes the verdict to temporal categories.
   - Rejected: put it in `sections.tsx`. The classification module is the one place that decides a
     class, and a pure function is testable without rendering a PDF.

2. **Texts.** A new `reportGeneration:plotVerdict` block, in `es` and `en`:
   - `title`: "Veredicto de la parcela" / "Plot verdict";
   - `ok` / `flagged` / `unknown`: "Sin pérdida detectada" / "Requiere verificación" / "Sin dato"
     (en: "No loss detected" / "Requires verification" / "No data");
   - `okText`: "Sin pérdida detectada en {{layers}}, {{period}}." (en: "No loss detected in
     {{layers}}, {{period}}.");
   - `flaggedText`: "Hallazgo sobre el umbral en {{layers}}. Verifica la parcela antes de concluir
     sobre su riesgo." (en: "Finding above the threshold in {{layers}}. Verify the plot before
     concluding on its risk.");
   - `unknownText`: "No se pudo calcular en {{layers}}, y ninguna capa supera el umbral." (en: "Could
     not be computed in {{layers}}, and no layer is above the threshold.");
   - `periodNotReported`: "período no informado" / "period not reported";
   - `ruleText` and `operatorText` for the methodology page (below).

   `{{layers}}` lists short layer labels joined with ", ": in `okText` every kept layer; in
   `flaggedText` the flagged ones; in `unknownText` the unknown ones. The label is
   `layerLabel(map, "short")` with a trailing year range removed (`/\s*\d{4}\s*[-–]\s*\d{4}$/`):
   the aliases keep their years ("GFW 2020-2023", `apps/api/app/maps/metadata/attributes/es/gfw.json:3`,
   and EUDR-2 no longer strips them, decision of 2026-12-01 in undp/monbo#192), so without it the
   sentence would read "GFW 2020-2023, TMF 2020-2023, 2021–2023", with two contradicting periods. The
   period the sentence states is always the coverage of decision 3. A label that is only a year
   range, or empty after stripping, falls back to the unstripped label.
   - Rejected: the full name (`layerLabel(map, "full")`): "Global Forest Watch (GFW 2020-2023)"
     keeps the years and makes the sentence long.

3. **Period in the ok sentence** (A3, decided by the user at Puerta 1, 2026-12-01): the years of `periodStart`–`periodEnd`
   ("2021–2023"), decided with the user at Puerta 1 (A3). When every kept layer has the same range, it is printed once; when they differ,
   each layer carries its own ("GFW 2021–2023, TMF 2021–2024") and `{{period}}` is dropped from the
   sentence (a second key `okTextPerLayer`: "Sin pérdida detectada en {{layers}}."). A layer
   without `periodStart` or `periodEnd` prints `periodNotReported` instead of a year. If EUDR-2 has
   merged a shared helper for the year range by the time the coder runs (it merges first), the
   coder uses it instead of a local one, and reuses its "period not reported" key instead of adding
   `periodNotReported`.

4. **Farm sheet** (A4, decided by the user at Puerta 1, 2026-12-01): a verdict card between the farm's data cards and "Resultados por
   categoría": the title, a `ResultChip` with the verdict's class and label, and the sentence. The
   per-category cards and "x de n categorías sin observaciones" stay. With `plotVerdict === null`
   the card is not drawn.

5. **Methodology page**: a heading "Veredicto de la parcela" with `ruleText` ("La parcela requiere
   verificación si cualquier capa de una categoría temporal, como Deforestación, supera el umbral,
   aunque las capas no coincidan entre sí. Si ninguna lo supera y alguna no se pudo calcular, el
   veredicto es «Sin dato». Sólo si todas las capas se calcularon y ninguna supera el umbral, el
   veredicto es «Sin pérdida detectada», con las capas y el período medidos.") and `operatorText`
   ("Este reporte entrega un hallazgo técnico sobre lo que detectaron las capas en su período. No
   concluye que el riesgo de la parcela sea despreciable: esa conclusión le corresponde al operador
   en su diligencia debida."), with English equivalents. The paragraph is fixed: it prints in every
   report, whatever the results.

## Risks / Trade-offs

- [Conflict with EUDR-2 and EUDR-6 in `sections.tsx` and `reportGeneration.json`] → own key block
  `plotVerdict`; the verdict card is a new component inserted at one point of `FarmSheetPage`; the
  branch rebases on `feat/eudr-report` once EUDR-2 merges, before asking for merge.
- [Period helper duplicated with EUDR-2] → decision 3: reuse EUDR-2's helper if it exists at
  rebase time.
- [A stored category label still reads "Libre de deforestación" on a share] → the verdict uses its
  own keys, not the category's labels, so the verdict reads right even before the manual relabel
  of change `eudr-result-language-zero-threshold`; the category chips follow the share.
- [Page overflow] The farm sheet gains a card; a farm with many categories may push results to a
  second page. → react-pdf wraps; the category cards already use `wrap={false}`.

## Hazards (Step 2b)

| File | Failure mode | Evidence |
|---|---|---|
| `apps/web/src/utils/report/sections.tsx` | Hot file: EUDR-2, 4, 6, 7 and 10 edit it; merge after EUDR-2, before EUDR-6 | undp/monbo#192, "Qué se puede hacer en paralelo"; PRs #206, #211, #212 touched it |
| `apps/web/src/utils/plotVerdict.ts` (new) | A class decided outside the classification module can count missing data as clean | `layerResults.ts:7-9`; `openspec/specs/result-classification/spec.md` |
| `apps/web/src/locales/{es,en}/reportGeneration.json` | Parallel units add keys; a key in one locale only fails `locales.test.ts` | `CLAUDE.md`, Testing; undp/monbo#192 |
| `apps/web/src/utils/report.test.tsx` | Matches whole page text; a new card shifts strings other tests match with regexes | `report.test.tsx:292-330` |

## Signal tracing

The verdict is a signal.

- **Emitter:** `plotVerdict` in `apps/web/src/utils/plotVerdict.ts`, called by `FarmSheetPage`.
- **Consumer:** the operator (and a competent authority in a check) reading the PDF; "Requiere
  verificación" tells them to verify the plot before declaring it in the DDS. Inside the app, N/A:
  no code branches on it.
- **State change:** N/A: the report is built in the browser and nothing is stored (no database, by
  design).
- **External record:** the PDF report the operator keeps as due-diligence evidence.

## API contract / data shape

N/A: web-only, reads existing fields (`temporal`, `periodStart`, `periodEnd`).

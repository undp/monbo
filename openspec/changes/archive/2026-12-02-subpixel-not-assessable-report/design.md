## Context

After `subpixel-not-assessable-classification`, `layerResult(value, category, t, language, scale)`
returns `notAssessableAt` and the label "No evaluable a N m" for a farm smaller than one pixel, and
`resultScale(farm, layer)` builds the scale. The report still calls `layerResult` without a scale
on the farm sheet (`apps/web/src/utils/report/sections.tsx:500`) and the map page (`:712`).

The verdict of EUDR-5 combines the classes of the temporal layers (`apps/web/src/utils/plotVerdict.ts:39-48`)
and its card writes one sentence per class (`sections.tsx:429-456`) with the `plotVerdict` keys
(`apps/web/src/locales/es/reportGeneration.json:161-172`). The methodology page prints the
"no data" paragraph and the verdict rule (`sections.tsx:866-876`). The sheet prints the area with
`parseAreaToHectares(area, 2, …)` (`sections.tsx:374-378`); stage 2 prints it with `formatArea`,
m² up to 5 000 m² (`apps/web/src/utils/polygons.ts:33-44`).

## Goals / Non-Goals

**Goals:** F07 reads "No evaluable a 30 m" on its layers and "No evaluable" as its verdict, never
"Sin pérdida detectada"; the report suggests higher-resolution imagery; the methodology and
`/documentation` explain the rule.

**Non-Goals:** changing EUDR-5's keys or sentences; changing which map pages exist.

## Decisions

### 1. The verdict layer knows its pixel size

`PlotVerdictLayer` gains `notAssessableAt: number | null`, filled from `LayerResult.notAssessableAt`
where the sheet builds the verdict (`sections.tsx:507-515`). `plotVerdict` does not change: its
class is still `classifyFarmInCategory` over the classes, so a not-assessable layer is `unknown`.

A new helper in `plotVerdict.ts`, next to `verdictLayerNames`:

```ts
/** The verdict's not-assessable layers, by pixel size, ascending: [{ size: 30, names: ["GFW", "TMF"] }]. */
export const notAssessableGroups = (layers: PlotVerdictLayer[]): { size: number; names: string[] }[]
```

using `verdictLayerNames` for the names, so they read like the other sentences.

The chip key is `plotVerdict:<class>` today (`sections.tsx:451-453`). The card picks
`subPixel:verdict` ("No evaluable" / "Not assessable") instead of `plotVerdict:unknown` when the
class is `unknown` and every `unknown` layer has `notAssessableAt !== null`.

The sentence:

- `flagged`: as today, then one `subPixel:verdictText` per group, then `subPixel:verifyText`.
- `unknown` with layers that could not be computed: `plotVerdict:unknownText` naming **only** the
  `unknown` layers with `notAssessableAt === null`, then the groups and `verifyText`.
- `unknown` with only not-assessable layers: the groups and `verifyText` (no `unknownText`).
- `ok`: unchanged (a not-assessable layer is never `ok`).

### 2. The layer row's note

`LayerResultRow` gains an optional note: when `result.notAssessableAt !== null`, it prints
`subPixel:rowNote` under the row, in the style of the coverage note (`sections.tsx:413-425`). The
finding is already hidden because `finding` is `null` (`:401-409`).

### 3. Area in m² for small farms

`farmArea` uses `parsePolygonArea` (`polygons.ts:13-24`) for a known area: "40 m²" up to 5 000 m²,
hectares with 2 decimals above, the same as stage 2. The `-1`/`null` guard stays.

### 4. Texts

New block `subPixel` in `reportGeneration.json` (`es` / `en`), nothing else touched:

- `verdict`: "No evaluable" / "Not assessable"
- `verdictText`: "No evaluable a {{size}} m en {{layers}}." / "Not assessable at {{size}} m in {{layers}}."
- `verifyText`: "La parcela es más chica que un píxel de esas capas: verifícala con imágenes de mayor resolución antes de concluir sobre su riesgo." / "The plot is smaller than one pixel of those layers: verify it with higher-resolution imagery before concluding on its risk."
- `rowNote`: "La parcela es más chica que un píxel de esta capa ({{size}} × {{size}} m). Verifícala con imágenes de mayor resolución." / "The plot is smaller than one pixel of this layer ({{size}} × {{size}} m). Verify it with higher-resolution imagery."
- `methodText`: "Una parcela más chica que un píxel de una capa (por ejemplo, menos de 900 m² con píxeles de 30 m) queda «No evaluable» en esa capa: la capa no puede decir en qué parte del píxel está la pérdida. Cuenta como dato faltante, nunca como sin pérdida, y conviene verificarla con imágenes de mayor resolución." / English equivalent.

The methodology page prints `methodText` right after `noDataText` (`sections.tsx:866`).

### 5. `/documentation`

One sentence at the end of "¿Por qué aparece N/D?" in
`apps/web/src/content/documentation/es/calculation.md:43-52` and its English twin: "Una finca más
chica que un píxel (menos de 900 m² con píxeles de 30 m) queda **No evaluable**: cuenta como sin
dato y conviene verificarla con imágenes de mayor resolución." About 30 words; the Spanish text has
roughly 80 left before the 1 400-word cap (`apps/web/src/utils/documentation.test.ts:134-142`), so
the coder runs that test and shortens the sentence, never other text, if it fails.

## Data shape / API contract / cross-stack wiring

N/A — PDF built in the browser; no API change.

## Hazards (Step 2b)

| File | Failure mode | Evidence |
|---|---|---|
| `apps/web/src/utils/report/sections.tsx` | Hot file: EUDR-2, 4, 5, 7 and 10 touched it; new code must not reorder existing blocks. | undp/monbo#192, "Conflictos en sections.tsx"; PRs #215, #217, #218, #219. |
| `sections.tsx` | The `-1` area sentinel must never print as a value. | `sections.tsx:374-378`. |
| `apps/web/src/utils/plotVerdict.ts` | A verdict must never read `ok` with a layer that was not measured. | `openspec/specs/result-classification/spec.md:110-118`. |
| `apps/web/src/locales/{es,en}/reportGeneration.json` | Hot file; parity test; new keys in their own block. | #192; `src/locales/locales.test.ts`. |
| `apps/web/src/content/documentation/{es,en}/calculation.md` | 1 400-word cap on the Spanish text. | `documentation.test.ts:134-142`. |
| `apps/web/src/utils/report.test.tsx` | Renders the PDF tree; text is upper-cased in chips (`sections.tsx:157-170`). | `report.test.tsx:380`. |

## Signal tracing

Consumes the "not assessable" signal of the first change. Emitter: `layerResult` →
`PlotVerdictLayer.notAssessableAt`. Consumer: the verdict card and the layer row. State change: the
verdict chip reads "No evaluable" instead of "Sin dato" in that case (class still `unknown`).
External record: the PDF the operator keeps as evidence.

## Risks / Trade-offs

- [Verdict chip "No evaluable" while the class is `unknown`] → same colour as "Sin dato"; the chip
  only names the reason. Counting stays the same everywhere.

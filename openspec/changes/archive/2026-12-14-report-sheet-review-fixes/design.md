## Context

The PDF report is built in the browser (`apps/web/src/utils/report.tsx`, pages in
`apps/web/src/utils/report/sections.tsx`). Today:

- `LayerResultRow` (`sections.tsx:365-419`) takes a per-layer `coverage` and prints
  `productionCoverageText` under the row (`sections.tsx:398-409`). The farm sheet passes it for
  every layer of every category (`sections.tsx:647-660`), and the map page passes it again for
  its layer (`sections.tsx:715-725`). So a sheet with GFW, TMF and IDEAM (all Deforestación)
  prints up to three lines, and each map page repeats its own.
- `productionCoverage(periodEnd, productionEnd, category)` (`utils/productionCoverage.ts:23-38`)
  returns `null`, `{ kind: "unknown" }` or `{ kind: "incomplete", months, coverageEnd,
  productionEnd }`; `productionCoverageText` (`productionCoverage.ts:41-52`) prints it with the
  keys `reportGeneration:productionCoverage.incomplete_one/_other` and `.unknown`
  (`locales/es/reportGeneration.json:144-148`).
- The sheet and the map page are titled `` `${t("reportGeneration:words:polygon")} n°${farm.id}` ``
  (`sections.tsx:492` and `sections.tsx:701`).
- When the country's `documents` field is in the report, the sheet always prints the
  Documentación card, with `phrases.noDocumentation` ("No disponible", `sections.tsx:600-604`,
  `locales/es/reportGeneration.json:41`) when the farm has none (`sections.tsx:573-607`).
- Stage 2's comment modal is titled `territorialAnalysis:…modalTitle`,
  "Comentario · Polígono n°{{id}}" (`locales/es/territorialAnalysis.json:93`, used at
  `components/page/territorialAnalysis/ResultCommentModal.tsx:57`).

## Goals / Non-Goals

**Goals:**

- One coverage notice per category on the farm sheet, none on the map pages, with the same
  facts as today (coverage end, production end, months, or "not reported").
- "Polígono <ID>" titles; no empty Documentación card.

**Non-Goals:**

- The summary page and its coverage notice (next change, `report-summary-page`).
- Changing how coverage is computed (`productionCoverage` stays the per-layer rule).
- Any "finca" → "parcela" wording: another branch owns it. "Polígono" stays as the PDF's word.
- Map pages per layer (PDF3 stays as it is).

## Decisions

### D1. A per-category coverage, grouped by coverage end

Add to `utils/productionCoverage.ts`:

```ts
export interface CoverageGroup {
  coverageEnd: string;      // yyyy-mm-dd
  productionEnd: string;
  months: number;           // as productionCoverage computes it
  layers: MapData[];        // the category's layers with this periodEnd, incomplete for the farm
}
export interface CategoryCoverage {
  incomplete: CoverageGroup[];  // one per distinct coverage end, in the layers' order
  unknown: MapData[];           // temporal layers without a valid periodEnd
  layerCount: number;           // the category's layers in the report
}
/** null when no layer of the category adds a notice (covered, or not temporal). */
export const categoryCoverage = (
  layers: MapData[], productionEnd: string, category: LayerCategory | null
): CategoryCoverage | null
```

It calls `productionCoverage(layer.periodEnd, productionEnd, category)` for each layer and
groups the incomplete ones with exactly this lookup (the falsify mutant targets it):

```ts
const group = incomplete.find((g) => g.coverageEnd === coverage.coverageEnd);
```

`categoryCoverageLines(coverage, t, language): string[]` returns the printed lines, incomplete
groups first, then the unknown line:

- incomplete group → `reportGeneration:categoryCoverage.incomplete` (plural on `count` = months):
  `"Cobertura incompleta en {{layers}}: hasta el {{coverageEnd}}, {{count}} meses antes del fin de la producción ({{productionEnd}})."`
  / `"Incomplete coverage in {{layers}}: up to {{coverageEnd}}, {{count}} months before production ended ({{productionEnd}})."`
- unknown → `reportGeneration:categoryCoverage.unknown`:
  `"Cobertura no informada por la fuente en {{layers}}: no se puede comparar con la fecha de producción."`
  / `"Coverage not reported by the source in {{layers}}: it can't be compared with the production date."`
- `{{layers}}`: when the group holds every layer of the category and there are at least two,
  `reportGeneration:categoryCoverage.allLayers` ("las {{count}} capas" / "all {{count}} layers");
  otherwise the layers' short labels (`layerLabel(map, "short")`, `utils/layerLabel.ts:8-19`)
  joined with `Intl.ListFormat(language, { type: "conjunction" })` ("GFW 2021–2023 y TMF
  2021–2023"). Days go through `formatReportDate` as today.

Alternatives rejected: (a) one line per category with only the earliest coverage end — loses
which layers stop when; (b) one line per category naming each layer with its own end — that is
today's repetition in one paragraph; (c) a verb that agrees with the number of layers
("llega/llegan") — two plurals in one i18next key; the "en {{layers}}:" form needs none.
`productionCoverageText` and the keys `productionCoverage.*` are removed (no other caller:
`productionCoverageText` is used only at `sections.tsx:407`).

### D2. Where the notice goes

The farm sheet's category card (`sections.tsx:630-661`) prints the lines after its layer rows,
in a `CoverageNotes` component styled as today's notice (`styles.coverageNote` plus
`styles.coverageNoteIncomplete` for incomplete lines, `styles.smallLightText` for unknown ones).
`LayerResultRow` loses its `coverage` prop. `MapPage` prints no coverage notice. The notice
still changes no result, chip or "x de y categorías sin observaciones" count.

### D3. Titles

One helper in `sections.tsx`, used by the sheet and the map page, written exactly:

```ts
const polygonTitle = (farm: FarmData, t: TFunction) =>
  `${t("reportGeneration:words:polygon")} ${farm.id}`;
```

The comment modal's keys become "Comentario · Polígono {{id}}" / "Comment · Polygon {{id}}".

### D4. Documentation

The card's condition becomes exactly `{plan.documents.inReport && farm.documents.length > 0 && (`
and the `!farm.documents.length` branch and the key `phrases.noDocumentation` (es and en) are
removed.

### D5. Tests locate sheets without "n°"

Every test that finds a page with `` page.includes(`n°${id}`) `` (`utils/report.test.tsx:420`,
`:457`, `:540`, `:580`, `:600`, `:701`, `:802`, `:828`, `:960`; `utils/reportFields.test.tsx:90`;
`utils/reportAcceptance.test.tsx:125`) switches to the title text `` `Polígono ${id} ` `` /
`` `Polygon ${id} ` `` (trailing space, so `F01` never matches `F010`), or to a regex on the
eyebrow plus title. No assertion's meaning changes.

## Hazards (Step 2b)

| File | Failure mode | Evidence |
|---|---|---|
| `utils/report/sections.tsx` | Moving the notice must not change any chip or the "x de y" count; the category card is `wrap={false}`, so a longer card can move to the next page but never split. | `sections.tsx:630-636`; spec `category-report` "The category's result is unchanged"; #215 introduced the line, #231 redesigned the pages. |
| `utils/productionCoverage.ts` | Days must be compared as text, never through `Date` (time-zone shift). | `productionCoverage.ts:15-17`, `:30`; spec says "compared as days, whatever the browser's time zone"; tests run `inTimeZone("America/Bogota")` (`report.test.tsx:874`). |
| `locales/{es,en}/reportGeneration.json` | A key in only one locale fails `locales/locales.test.ts`; removed keys must leave no caller. | `locales/locales.test.ts:49-50`; callers of `noDocumentation` only at `sections.tsx:602`. |
| `locales/{es,en}/territorialAnalysis.json` | Another branch is changing "finca" → "parcela" in the UI: a merge conflict on this file is likely; touch only `modalTitle`. | Task brief; `territorialAnalysis.json:93`. |
| `utils/reportAcceptance.test.tsx` | EUDR acceptance: only wording and the page locator may change; every case keeps its meaning (coverage incomplete, 13 months). | CLAUDE.md "EUDR acceptance"; `reportAcceptance.test.tsx:261-274`. |
| `utils/report.test.tsx`, `utils/reportFields.test.tsx` | Page locators on "n°" (D5); `reportFields` asserts no "No disponible" when documents are off — must stay. | `reportFields.test.tsx:241-249`. |
| `utils/productionCoverage.test.ts` | Its `productionCoverageText` tests go with the function. | `productionCoverage.test.ts:52-80`. |
| `ResultCommentModal.test.tsx`, `LayerResultsTable.test.tsx` | Assert the old title literally. | `ResultCommentModal.test.tsx:43`, `:50`; `LayerResultsTable.test.tsx:387`. |

## Data shape / API contract / cross-stack wiring

- Data shape: `CategoryCoverage` above, internal to the web. No stored state.
- API contract: N/A — no route or model changes.
- Cross-stack wiring: N/A — web only.

## Signal tracing

N/A — the change introduces no marker, verdict or state read by another stage.

## Risks / Trade-offs

- [Layers of one category with different coverage ends print two lines] → Rare (one line per
  distinct end); still far fewer than today's one per layer.
- [The sample PDFs in `public/files/examples/` go stale] → Regenerated once at the end of the
  batch (`report-download-format-steps`, manual orchestrator step).

## Assumptions (minor details decided by default)

- The notice sits at the end of the category card, after its rows.
- Dates keep the report's "d MMM yyyy" ("31 dic 2023"), not the review's "dic 2023": the
  report writes every date one way (spec `category-report`, "The report writes numbers and
  dates one way").
- "las N capas" only for two or more layers that are all incomplete with the same end;
  otherwise the layers are named.

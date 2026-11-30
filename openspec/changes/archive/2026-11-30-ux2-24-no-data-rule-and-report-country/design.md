## Context

At HEAD 55532e5 (earlier changes of the batch may have moved lines; find each spot by its symbol):

- `utils/layerResults.ts:135-139` `classifyFarmInCategory`: any `flagged` → flagged; none and any
  `unknown` (or no classes) → unknown; else ok. `:169-176` `CategorySummary` (`category`,
  `layerIds`, `counts`); `:181-206` `summarizeCategories` counts farms per class.
- `territorialAnalysis/CategorySummaryCards.tsx:163-168`: one line,
  `t("territorialAnalysis:results.flaggedAndNoData", { flagged, unknown })` =
  "{{flagged}} con observaciones · {{unknown}} sin dato" (`locales/es/territorialAnalysis.json:63`).
- `utils/report/sections.tsx:165` `countryText = getCommaSeparatedUniqueTexts(pluck(farmsData, "country"))`
  (raw codes), shown at `:210-215` after `reportGeneration:phrases:originCountry`; `:350-353` the
  farm sheet's place `${farm.country} / ${farm.region}`. `CoverPage` gets `language` (`:155-160`).
- `utils/countries.ts:713-717` `getCountryName(code, "en" | "es")`, null for an unknown code;
  already used with `?? code` in `polygonsValidation/PageFooter.tsx:19-22`.
- `utils/report.test.tsx:129-145` the cover's text; `:175-218` the farm sheets. The factory farm is
  in `CR`, region "Alajuela" (`test/factories.ts:16-27`).

## Goals / Non-Goals

**Goals:** a user can find out why a farm is "sin dato" and which farms are; the report names the
country.

**Non-Goals:** changing the rule; the PDF's layout; exports.

## Decisions

### 1. The unknown farms travel with the summary

`CategorySummary` gains `unknownFarmIds: string[]` (in the farms' order). `summarizeCategories`
pushes `farm.id` when `classifyFarmInCategory(classes) === "unknown"`. Rejected: recomputing the
IDs in the component (the rule would be applied in two places).

### 2. "N sin dato" explains itself

The line becomes two parts joined by " · ": `results.flaggedCount` "{{count}} con observaciones"
and `results.noDataCount` "{{count}} sin dato". When the count is above 0, the second part is a
`button` (text look, dotted underline, at least 24 px high) wrapped in an MUI `Tooltip` with
`describeChild`, whose title holds `results.noDataRule` ("Una finca queda sin dato en esta
categoría cuando ninguna de sus capas la marca y al menos una no tiene resultado para ella.") and
`results.noDataFarms` ("Fincas: {{ids}}") with the first 10 IDs, plus `results.noDataMore`
("y {{count}} más") beyond 10. `const NO_DATA_IDS_SHOWN = 10;`. `flaggedAndNoData` is removed.
Rejected: a modal (heavier than a hint), listing every ID (a 2,000-farm list in a tooltip).

### 3. Country names in the report

`sections.tsx` adds
`const countryName = (code: string, language: string) => getCountryName(code, language === "en" ? "en" : "es") ?? code;`
and uses it in `countryText` (mapping the unique codes before joining) and in the farm sheet's
`place`. The country stays exactly as uploaded when unknown.

## Data shape

`CategorySummary` gains `unknownFarmIds: string[]`. No `DataContext` change.

## API contract

N/A: web only; the farms' `country` stays the ISO code the API returns.

## Cross-stack wiring

N/A.

## Signal tracing

N/A: no signal.

## Failure modes

- A category with no unknown farm: plain text "0 sin dato", no tooltip.
- A country code the table doesn't know: the code is printed, as today.

## Risks / Trade-offs

- [The PDF's cover line gets longer] → a country name is at most a few words; the cover row
  already wraps (`styles.coverRowText`).

## Hazards (Step 2b)

| File | Failure mode | Evidence |
|---|---|---|
| `utils/layerResults.ts` | ux2-04 adds `summarizeFarmResults` here; the classification must stay in `classifyFarmInCategory` | `d57914ad` ("stop counting no-data farms as free"); ux2-04 |
| `utils/layerResults.test.ts` | pins the counts with `toMatchObject`; add the IDs without breaking it | `layerResults.test.ts:236-251` |
| `territorialAnalysis/CategorySummaryCards.tsx` | its first test reads the whole line as one text node | `CategorySummaryCards.test.tsx:53-62` |
| `territorialAnalysis/CategorySummaryCards.test.tsx` | the line's assertions change shape (two parts) | `:53-62` |
| `utils/report/sections.tsx` | the PDF is evidence; only the country text changes; react-pdf has no theme | `4d59e94`; `interface-style` "Result colors come from the theme" |
| `utils/report.test.tsx` | renders the whole document (slow); cover text via `pagesText` | `report.test.tsx:129-145` |
| `locales/{es,en}/territorialAnalysis.json` | parity and used keys (`flaggedAndNoData` removed only with its use) | `src/locales/locales.test.ts`, `usedKeys.test.ts` |

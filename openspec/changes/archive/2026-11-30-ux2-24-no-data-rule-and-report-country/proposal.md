## Why

Two explanations are missing where users read results. On the stage 2 summary cards, "2 sin
dato" counts a farm as "no data" in a category even when two of its layers say "Libre", and
nothing says why nor which farms (MB-44). On the PDF report's cover, the country of origin prints
the ISO code ("País de origen: CO") instead of its name, and each farm sheet does the same
(MB-46). The report is audit evidence: a code the reader has to look up is a defect.

## What Changes

- The summary card's "N sin dato" becomes a control with a tooltip that states the rule (a farm
  is "sin dato" in a category when no layer of it flags the farm and at least one layer has no
  result for it) and lists those farms' IDs, at most 10 and "y N más" (MB-44).
- The report's cover and farm sheets name the country in the report's language ("Colombia"),
  falling back to the code for an unknown one (MB-46).

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `territorial-analysis`: a requirement for explaining "sin dato" on the summary cards.
- `category-report`: a requirement for country names in the report.

## Impact

- Web only: `utils/layerResults.ts` (`summarizeCategories` also returns the unknown farms' IDs),
  `components/page/territorialAnalysis/CategorySummaryCards.tsx`, `utils/report/sections.tsx`,
  tests and `locales/{es,en}/territorialAnalysis.json`.
- The PDF changes in content (a name instead of a code), not in layout or type scale.

## Non-goals

- Changing the "sin dato" rule itself (`classifyFarmInCategory`): it is the documented
  classification, shared with the report.
- The PDF's typography (kept out of the type scale on purpose, see ux2-01).
- Country names in the Excel or GeoJSON exports.

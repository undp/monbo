Groups 1 and 2 are mutually disjoint in files; group 2 uses what group 1 adds; group 3 is
independent. Mutant commands run from the repository root with
`node "${INVENTURES_PIPELINE_HOME:-$HOME/.inventures-pipeline}/current/runtime/falsify.mjs"`; each
`--find` literal is the code design.md prescribes. If the final code spells it differently, use
the equivalent single-site edit and record it in your report. Tests are written first; a fix
tripwire is observed red against the tree before its fix. New text sizes use only `FONT_SIZE`
values (`config/typeScale.ts`); the PDF's styles are not touched.

## 1. The unknown farms' IDs

Files: apps/web/src/utils/layerResults.ts, apps/web/src/utils/layerResults.test.ts

- [x] 1.1 `layerResults.test.ts`, fix tripwire (red pre-change: no field): in "counts each farm
      once per category" the deforestation summary has `unknownFarmIds: ["C"]` and the frontier
      one `["D"]`; the counts stay as pinned. Mutant:
      `--file apps/web/src/utils/layerResults.ts --find 'if (farmClass === "unknown") unknownFarmIds.push(farm.id);' --replace '' --test apps/web/src/utils/layerResults.test.ts`.
- [x] 1.2 `layerResults.ts`: Decision 1 (`const farmClass = classifyFarmInCategory(classes);`,
      the count and the push).

## 2. "N sin dato" explains itself

Files: apps/web/src/components/page/territorialAnalysis/CategorySummaryCards.tsx, apps/web/src/components/page/territorialAnalysis/CategorySummaryCards.test.tsx, apps/web/src/locales/es/territorialAnalysis.json, apps/web/src/locales/en/territorialAnalysis.json

- [x] 2.1 Locales (es, en): `results.flaggedCount` "{{count}} con observaciones" / "{{count}}
      with findings", `results.noDataCount` "{{count}} sin dato" / "{{count}} no data",
      `results.noDataRule` (Decision 2) / "A farm has no data in this category when none of its
      layers flags it and at least one has no result for it.", `results.noDataFarms` "Fincas:
      {{ids}}" / "Farms: {{ids}}", `results.noDataMore` "y {{count}} más" / "and {{count}} more";
      remove `results.flaggedAndNoData`.
- [x] 2.2 `CategorySummaryCards.test.tsx`:
      a) fix tripwire (red pre-change: plain text): in the first case, the deforestation card has
         the texts "1 con observaciones" and a button "1 sin dato"; focusing it shows a `tooltip`
         with the rule and "Fincas: C". The frontier card's "0 sin dato" is not a button. Mutant:
         `--file apps/web/src/components/page/territorialAnalysis/CategorySummaryCards.tsx --find 'counts.unknown > 0 ?' --replace 'false ?' --test apps/web/src/components/page/territorialAnalysis/CategorySummaryCards.test.tsx`.
      b) fix tripwire: with 12 farms "sin dato", the tooltip lists 10 IDs and "y 2 más". Mutant:
         `--file apps/web/src/components/page/territorialAnalysis/CategorySummaryCards.tsx --find 'const NO_DATA_IDS_SHOWN = 10;' --replace 'const NO_DATA_IDS_SHOWN = 100;' --test apps/web/src/components/page/territorialAnalysis/CategorySummaryCards.test.tsx`.
      c) regression guard: "paints the meter's … segments" stays green.
- [x] 2.3 `CategorySummaryCards.tsx`: Decision 2.

## 3. Country names in the report

Files: apps/web/src/utils/report/sections.tsx, apps/web/src/utils/report.test.tsx

- [x] 3.1 `report.test.tsx`:
      a) fix tripwire (red pre-change: "CR"): the cover matches `/País de origen\s*:\s*Costa Rica/`
         and F01's sheet contains "Costa Rica / Alajuela"; in English, "Costa Rica" too. Mutant:
         `--file apps/web/src/utils/report/sections.tsx --find 'getCountryName(code, language === "en" ? "en" : "es") ?? code' --replace 'code' --test apps/web/src/utils/report.test.tsx`.
      b) fix tripwire: a farm with `country: "XX"` shows "XX / Alajuela" on its sheet. Mutant:
         `--file apps/web/src/utils/report/sections.tsx --find '?? code;' --replace '?? "";' --test apps/web/src/utils/report.test.tsx`
         (if the helper is written on one line ending in `?? code;`, that is the site).
- [x] 3.2 `sections.tsx`: Decision 3.

## 4. Check

- [ ] 4.1 From `apps/web`: `pnpm exec tsc --noEmit`, `pnpm run lint` and `pnpm test` pass.
- [x] 4.2 `openspec validate ux2-24-no-data-rule-and-report-country --strict` passes.

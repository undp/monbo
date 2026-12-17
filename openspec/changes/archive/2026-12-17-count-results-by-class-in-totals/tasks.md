Paths are relative to `apps/web/`. Mutants run from the repository root with
`node "$HOME/.inventures-pipeline/current/runtime/falsify.mjs" --file <path> --find <literal> --replace <literal> --test <test path>`.
A fix tripwire must be seen failing on the tree before the change it covers.

## 1. The counts and their chips

Files: apps/web/src/hooks/useNoObservationsCountByMap.tsx, apps/web/src/hooks/useResultCountsByMap.tsx, apps/web/src/hooks/useResultCountsByMap.test.tsx, apps/web/src/hooks/useValidFarmsDataForValidationPage.test.tsx, apps/web/src/components/page/territorialAnalysis/NoObservationsCounterChip.tsx, apps/web/src/components/page/territorialAnalysis/NoObservationsCounterChip.test.tsx, apps/web/src/components/page/territorialAnalysis/ResultCounterChips.tsx, apps/web/src/components/page/territorialAnalysis/ResultCounterChips.test.tsx, apps/web/src/utils/resultLabels.test.ts, apps/web/src/locales/*/territorialAnalysis.json

- [x] 1.1 Move the hook's tests from the two files that hold them to `useResultCountsByMap.test.tsx`. They check the three counts with the category's threshold; a farm smaller than the pixel counts as `unknown`; the counts add up to the farms; `null` when every farm is `unknown`, and for a layer without a category. Update `resultLabels.test.ts` to read `counts.ok`. Fix tripwire.
- [x] 1.2 Write the hook (D1). Mutant: in `useResultCountsByMap.tsx`, `--find "flagged: groups.flagged.length" --replace "flagged: farmsData.length - groups.ok.length"`.
- [x] 1.3 Test the chips in `ResultCounterChips.test.tsx`: 9/3/0 shows "9" and "3" and no gray counter; 8/2/2 adds "2 sin dato" ("2 no data" in English), and 8/3/1 adds "1 sin dato"; 12/0/0 shows a red "0"; the names read "Libre de deforestación: 9" and the category's own `flagged` label, with an `&` unescaped; green and red take `FLOW_RESULT_PILL` and their icons inherit the chip's color whichever is styled first; `null` shows one "Sin dato" chip with the theme's no-data colors. Fix tripwire.
- [x] 1.4 Write the component and the copy (D2 to D4). Mutant: in `ResultCounterChips.tsx`, `--find "counts.unknown > 0" --replace "counts.unknown > 1"`.

## 2. The table and the selector

Files: apps/web/src/components/page/territorialAnalysis/LayerResultsTable.tsx, apps/web/src/components/page/territorialAnalysis/LayerResultsTable.test.tsx, apps/web/src/components/page/territorialAnalysis/ResultsMapSelector.tsx, apps/web/src/components/page/territorialAnalysis/ResultsMapSelector.test.tsx

- [x] 2.1 In `LayerResultsTable.test.tsx`, the footer reads "Total" under Productor, and for 3 `ok`, 1 `flagged` and 1 without a result it shows 3, 1 and "1 sin dato"; a search or a filter hides it. Fix tripwire. Mutant: `--file apps/web/src/components/page/territorialAnalysis/LayerResultsTable.tsx --find "if (hasActiveFilters(filteredData, columns, filters)) return undefined;" --replace ""`.
- [x] 2.2 New `ResultsMapSelector.test.tsx`: an option and the closed selector show the same counters as the table for that layer. Fix tripwire. Mutant: in `ResultsMapSelector.tsx`, `--find "item.mapId === Number(option.value)" --replace "item.mapId !== Number(option.value)"`.
- [x] 2.3 Use the hook and the component in both files.

## 3. Checks

- [ ] 3.1 From `apps/web`: `pnpm exec tsc --noEmit`, `pnpm run lint`, `pnpm test` and `pnpm run build` exit 0, and `git grep -n "NoObservations" -- src` finds nothing.
- [ ] 3.2 By hand, since jsdom has no layout: with three layers and farms of the three classes, at 1366 and 390 px and in both languages, the totals row and the map's selector read well and nothing overlaps.

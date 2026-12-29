Tripwires run with `node "${INVENTURES_PIPELINE_HOME:-$HOME/.inventures-pipeline}/current/runtime/falsify.mjs" --file <path> --find <literal> --replace <literal> --test <test path> [--expect red|green]`, from `apps/web`. A **fix tripwire** must be observed red on the pre-change tree (write the test first, run it, then implement); a **regression guard** is falsified by applying its mutant to the post-change tree (`--expect red`). Groups 1 and 2 are disjoint from each other; group 3 touches only the four callers and their tests.

## 1. Matching helper and shared farm fields

Globs: apps/web/src/utils/search.ts, apps/web/src/utils/search.test.ts, apps/web/src/utils/farmSearch.ts

- [x] 1.1 Create `apps/web/src/utils/search.ts` with `normalizeSearchText` and `exactMatches` as in design D1 (keep the literals `tokens.every(` and `removeDiacritics(text)` verbatim), and the `SearchSpec<T>` interface of design D2.
- [x] 1.2 Create `apps/web/src/utils/farmSearch.ts` with `FARM_SEARCH` and `FARM_VIEW_SEARCH` (or a memo-stable `farmViewSearch<V>()`) as in design D3, from the single literal `["id", "producer", "cropType"]`.
- [x] 1.3 Test `apps/web/src/utils/search.test.ts` (unit, `exactMatches` and `normalizeSearchText`):
  - "co-libre" over CO-LIBRE/CO-MEDIA returns only CO-LIBRE; "F-001" over F-001/F-010/F-100 returns only F-001; "001" returns only F-001.
  - "perez" finds producer "Juan Pérez". **Regression guard**: `--file src/utils/search.ts --find "removeDiacritics(text)" --replace "text" --test src/utils/search.test.ts --expect red`.
  - "juan café" over {Juan Pérez, Café} and {Ana Soto, Café} returns only Juan Pérez's farm. **Regression guard**: `--file src/utils/search.ts --find "tokens.every(" --replace "tokens.some(" --test src/utils/search.test.ts --expect red`.
  - "  CO-LIBRE  " (extra spaces, upper case) matches CO-LIBRE; an all-space query returns every item in order.
  - Order kept: list [F02 "Ana", F01 "Ana"], query "ana" → [F02, F01].

## 2. `useSearch`: exact first, fuzzy fallback

Globs: apps/web/src/hooks/useSearch.tsx, apps/web/src/hooks/useSearch.test.tsx

- [x] 2.1 Rewrite `apps/web/src/hooks/useSearch.tsx` per design D2: third parameter `SearchSpec<T>`; empty or whitespace-only query returns `list` itself; exact pass via `exactMatches`; the line `if (exact.length > 0) return exact;` verbatim; otherwise Fuse with `{ threshold: 0.5, ignoreDiacritics: true, keys: spec.keys }`, memoized on `[list, spec]`. Update the JSDoc.
- [x] 2.2 Update `apps/web/src/hooks/useSearch.test.tsx` to the new spec type (a stable module-level `SearchSpec<Producer>`; drop the `IFuseOptions` constants). Keep "returns the whole list for an empty query" (identity) and "finds an approximate match" ("Mra" → Luis Mora, now through the fallback). **Regression guard** for the fallback: `--file src/hooks/useSearch.tsx --find "if (exact.length > 0) return exact;" --replace "return exact;" --test src/hooks/useSearch.test.tsx --expect red`.
- [x] 2.3 Add to `useSearch.test.tsx`, over farms CO-LIBRE, CO-MEDIA, CO-BAJA with the farm spec of group 1:
  - **Fix tripwire**: "co-libre" returns exactly [CO-LIBRE] (red pre-change: Fuse also returns CO-MEDIA and CO-BAJA). Post-change mutant: `--file src/hooks/useSearch.tsx --find "if (exact.length > 0) return exact;" --replace "if (exact.length < 0) return exact;" --test src/hooks/useSearch.test.tsx --expect red`.
  - **Fix tripwire**: "F-001" over F-001/F-010/F-100 returns exactly [F-001] (red pre-change). Same mutant as above.
  - A typo with no exact match ("co-librx") returns CO-LIBRE first (fallback), and "perez" over "Ana Pérez" matches without accents.

## 3. The four screens search the same fields

Globs: apps/web/src/components/page/polygonsValidation/ValidationResultsTable.tsx, apps/web/src/components/page/polygonsValidation/ValidationResultsTable.test.tsx, apps/web/src/components/page/territorialAnalysis/LayerResultsTable.tsx, apps/web/src/components/page/territorialAnalysis/LayerResultsTable.test.tsx, apps/web/src/components/page/territorialAnalysis/FarmsList.tsx, apps/web/src/components/page/territorialAnalysis/MapView.test.tsx, apps/web/src/components/page/reportGeneration/ReportFarmList.tsx, apps/web/src/components/page/reportGeneration/ReportPageContent.test.tsx

- [x] 3.1 `ValidationResultsTable.tsx`: remove `SEARCH_KEYS` and the `searchOptions` memo; search with the shared view spec (design D3).
- [x] 3.2 `LayerResultsTable.tsx`, `FarmsList.tsx`, `ReportFarmList.tsx`: remove the local options and search with `FARM_SEARCH`.
- [x] 3.3 `ValidationResultsTable.test.tsx`: **fix tripwire** "lists only the exact ID": with `?search=CO-003`, CO-003 is listed and CO-006/CO-007 are not (pick a tab where those rows coexist; red pre-change because Fuse matches the shared `CO-00` prefix). Post-change mutant: `--file src/hooks/useSearch.tsx --find "if (exact.length > 0) return exact;" --replace "if (exact.length < 0) return exact;" --test src/components/page/polygonsValidation/ValidationResultsTable.test.tsx --expect red`. The existing "filters by the search" and "counts the rows a search leaves" stay green.
- [x] 3.4 `LayerResultsTable.test.tsx`: **fix tripwire** "searches the crop": give one farm `cropType: "Cacao"` (fixtures default to "Café", `test/factories.ts:41`), `?search=cacao` lists only that farm (table rows on desktop; red pre-change, keys were ID and producer). Post-change mutant: `--file src/utils/farmSearch.ts --find '["id", "producer", "cropType"]' --replace '["id", "producer"]' --test src/components/page/territorialAnalysis/LayerResultsTable.test.tsx --expect red`. The existing "hides the summary while a search narrows the list" stays green.
- [x] 3.5 `MapView.test.tsx` (covers `FarmsList`): **fix tripwire** with `?search=cacao` and one "Cacao" farm among others, the map's farm list shows only that farm. Same mutant as 3.4 with `--test src/components/page/territorialAnalysis/MapView.test.tsx`.
- [x] 3.6 `ReportPageContent.test.tsx` (covers `ReportFarmList`): **fix tripwire** with `?search=cacao` and one "Cacao" farm, only that farm's checkbox is listed. Same mutant as 3.4 with `--test src/components/page/reportGeneration/ReportPageContent.test.tsx`. The existing "selects all within the search only" stays green.

## 4. Checks

Globs: apps/web/src/**

- [ ] 4.1 From `apps/web`: `pnpm exec tsc --noEmit`, `pnpm run lint`, and `pnpm exec vitest run src/utils/search.test.ts src/hooks/useSearch.test.tsx src/components/page/polygonsValidation src/components/page/territorialAnalysis src/components/page/reportGeneration` green.
- [x] 4.2 No other `useSearch` caller remains on the old `IFuseOptions` argument (`grep -rn "useSearch" src --include='*.tsx' --include='*.ts'`).

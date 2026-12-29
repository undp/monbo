## Context

`useSearch` (`apps/web/src/hooks/useSearch.tsx:14-35`) builds a Fuse index with `threshold: 0.5` (line 22) merged with the caller's options, and returns `fuse.search(query)` in relevance order, or the whole list for an empty query (lines 28-32). Its four callers pass different keys:

| Screen | Caller | Keys today |
|---|---|---|
| Stage 1 results | `components/page/polygonsValidation/ValidationResultsTable.tsx:59` (`SEARCH_KEYS`), used at 254-255 over `FarmValidationView` | `farm.id`, `farm.producer`, `farm.cropType` |
| Stage 2 results (table and phone cards) | `components/page/territorialAnalysis/LayerResultsTable.tsx:57` (`SEARCH_OPTIONS`), used at 95 | `id`, `producer` |
| Stage 2 map list | `components/page/territorialAnalysis/FarmsList.tsx:51-53`, an inline options object | `producer`, `id` |
| Report farm list | `components/page/reportGeneration/ReportFarmList.tsx:34` (`SEARCH_OPTIONS`), used at 188 | `id`, `producer` |

Measured with the repo's `fuse.js` and those options (explore session, 2026-12-28): `co-libre` → CO-LIBRE, CO-MEDIA, CO-BAJA; `F-001` → F-001, F-010, F-100; `sin def` → all four CO-* farms.

`removeDiacritics` already exists (`apps/web/src/utils/strings.ts:13-15`) and `ColumnFilterMenu` already filters by normalized substring (`components/page/flow/ColumnFilterMenu.tsx:42`, `:75-77`); that menu is out of scope.

## Goals / Non-Goals

**Goals:**
- Exact-first matching on all four screens, fuzzy only as a fallback with zero exact matches.
- One definition of the searched fields (ID, producer, crop type) shared by the four screens.

**Non-Goals:**
- No notice for the fuzzy fallback (decided with the user).
- No change to `ColumnFilterMenu`, to the search placeholders ("Buscar polígono o productor" and similar), to `SearchBar` or to the `?search=` URL handling.
- No highlighting of matches, no new search fields beyond the three.

## Decisions

### D1. Pure matching helper in `utils/search.ts`

New file `apps/web/src/utils/search.ts`:

```ts
/** Lower case, without accents, runs of whitespace as one space, trimmed. */
export const normalizeSearchText = (text: string): string =>
  removeDiacritics(text).toLowerCase().replace(/\s+/g, " ").trim();

/** The items where every word of the query is inside one of its values; list order kept. */
export const exactMatches = <T,>(
  list: readonly T[],
  query: string,
  values: (item: T) => ReadonlyArray<string | null | undefined>
): T[] => {
  const tokens = normalizeSearchText(query).split(" ").filter(Boolean);
  if (tokens.length === 0) return [...list];
  return list.filter((item) => {
    const texts = values(item).map((value) => normalizeSearchText(value ?? ""));
    return tokens.every((token) => texts.some((text) => text.includes(token)));
  });
};
```

The literal `tokens.every(` and `removeDiacritics(text)` are the mutation targets of the tripwires in `tasks.md`; keep them verbatim.

*Alternative rejected:* Fuse extended search (`useExtendedSearch` with `'` exact-include tokens). It would keep one engine, but its token semantics (OR with `|`, AND with spaces across keys) and its scoring order are harder to reason about than a filter, and it would still reorder exact results.

### D2. `useSearch` takes a search spec: keys for Fuse, values for the exact pass

```ts
export interface SearchSpec<T> {
  /** Fuse key paths for the fallback, e.g. "id" or "farm.id". */
  keys: string[];
  /** The same fields as strings, for the exact pass. */
  values: (item: T) => ReadonlyArray<string | null | undefined>;
}

export const useSearch = <T,>(list: T[], searchValue: string, spec: SearchSpec<T>): T[]
```

Inside: an empty (whitespace-only) query returns `list` itself (the existing "returns the whole list for an empty query" test checks identity with `toBe`); otherwise `const exact = exactMatches(list, searchValue, spec.values);` then the line `if (exact.length > 0) return exact;` (verbatim: it is a tripwire target), else `fuse.search(searchValue).map((res) => res.item)` with the Fuse index built from `{ threshold: 0.5, ignoreDiacritics: true, keys: spec.keys }`, memoized on `[list, spec]` as today. The three-argument call shape is unchanged for callers; the third argument changes type from `IFuseOptions<T>` to `SearchSpec<T>`.

*Alternative rejected:* read the exact-pass values from the Fuse key paths (`Fuse.config.getFn`). It avoids a second accessor but couples the exact pass to a Fuse internal; an explicit `values` accessor is typed and trivially testable.

### D3. One shared definition of the farm fields: `utils/farmSearch.ts`

```ts
const FARM_SEARCH_FIELDS = ["id", "producer", "cropType"] as const;

/** Farm ID, producer and crop type: what every farm search looks in. */
export const FARM_SEARCH: SearchSpec<FarmData> = {
  keys: [...FARM_SEARCH_FIELDS],
  values: (farm) => FARM_SEARCH_FIELDS.map((field) => farm[field]),
};

/** The same fields, for a list of items that carry their farm under `farm`. */
export const FARM_VIEW_SEARCH: SearchSpec<{ farm: FarmData }> = {
  keys: FARM_SEARCH_FIELDS.map((field) => `farm.${field}`),
  values: ({ farm }) => FARM_SEARCH.values(farm),
};
```

Module-level constants, so `useSearch`'s memo stays stable (today `FarmsList` passes a new object each render, rebuilding the index every render; this removes that). Callers:

- `ValidationResultsTable.tsx`: drop `SEARCH_KEYS` (line 59) and `searchOptions` (line 254); call `useSearch<FarmValidationView>(tabViews, searchValue, FARM_VIEW_SEARCH)`. `FarmValidationView` has `farm: FarmData` (`utils/validationResults`), so it is assignable to `{ farm: FarmData }`; if TypeScript's variance on the `values` parameter refuses it, type `FARM_VIEW_SEARCH` generically (`<V extends { farm: FarmData }>`) as a small factory `farmViewSearch<V>()` returning a memo-stable constant — decide in code, keep one definition of the fields.
- `LayerResultsTable.tsx`: drop `SEARCH_OPTIONS` (line 57); `useSearch(farmsData, searchValue ?? "", FARM_SEARCH)`.
- `FarmsList.tsx`: replace the inline options (lines 51-53) with `FARM_SEARCH`.
- `ReportFarmList.tsx`: drop `SEARCH_OPTIONS` (line 34); `useSearch(farmsData, search, FARM_SEARCH)`.

The literal `["id", "producer", "cropType"]` in `utils/farmSearch.ts` is a tripwire target; keep it verbatim.

### D4. Order

Exact matches keep the list's order (D1 is a filter). The fuzzy fallback keeps Fuse's relevance order, as today. `FarmsList` re-sorts its rows anyway (`orderBy` at `FarmsList.tsx:75-76`), and the stage 1 and stage 2 tables apply their own column sort when the user picks one, so this only shows where no sort is applied.

### API contract, data shape, cross-stack wiring

N/A: web-only behaviour; no route, model, `openapi.json` or `schema.d.ts` change.

### Signal tracing

N/A: the change introduces no signal (no marker, state or event one stage emits for another).

## Hazards (Step 2b)

| File | Failure mode | Evidence |
|---|---|---|
| `apps/web/src/hooks/useSearch.tsx` | Returning a new array for an empty query breaks callers/tests that rely on identity (`toBe(PRODUCERS)`) and re-renders memoized children. | `hooks/useSearch.test.tsx` "returns the whole list for an empty query"; only touched by #54 (monorepo move). |
| `apps/web/src/utils/search.ts` (new) | `"".split(" ")` yields `[""]`; without `filter(Boolean)` an all-space query matches everything through an empty token (harmless) but a query with double spaces must not create empty tokens. | None (new file). |
| `apps/web/src/utils/farmSearch.ts` (new) | A non-constant spec (built inside a component) rebuilds the Fuse index each render. | `FarmsList.tsx:51-53` does exactly that today. |
| `apps/web/src/components/page/polygonsValidation/ValidationResultsTable.tsx` | The results count subtitle ("<shown> de <total> elementos") is derived from `rows`; it must keep counting the search's rows. | `ValidationResultsTable.test.tsx:685-690` ("counts the rows a search leaves"); spec `validation-results` "The results count follows the search and the filters" (text unchanged, so no MODIFIED copy). Recent history: #313, #294, #280. |
| `apps/web/src/components/page/territorialAnalysis/LayerResultsTable.tsx` | The phone summary hides "while a search or a filter narrows the list"; it must keep keying off the search value, not the result length. | `LayerResultsTable.test.tsx:550-557`; commit 499b9266 (#316, phone results and search). |
| `apps/web/src/components/page/territorialAnalysis/FarmsList.tsx` | Rows are re-sorted by value after the search (`orderBy`), so an order assertion there would test the sort, not the search. | `FarmsList.tsx:75-76`; history #286, #285, #280. |
| `apps/web/src/components/page/reportGeneration/ReportFarmList.tsx` | "Select all" acts only on the searched farms; a farm the search hides must stay ticked. | `ReportPageContent.test.tsx:161-175` ("selects all within the search only"); history #286, #246. |
| Test fixtures (`apps/web/src/test/factories.ts`) | `makeFarm` defaults `cropType: "Café"` for every farm, so a crop search test must give one farm a different crop or it matches all. | `test/factories.ts:41`. |

No `docs/` page describes the search behaviour (grep of `docs/` and `apps/web/README.md` for Fuse/fuzzy/useSearch found nothing), so none goes stale.

## Risks / Trade-offs

- [A query with one right word and one typo ("ana perz") matches nothing exactly, since every word must match, so it goes to the fuzzy fallback] → acceptable: the fallback exists for exactly that case.
- [One exact match hides near misses: searching "F-01" lists F-010 and F-011 but never a typo'd "F-0l"] → accepted: exact first is the decided rule.
- [Fuzzy fallback still lists loose matches for a pure typo (threshold 0.5)] → accepted by the user; only reached when nothing matches exactly.
- [Searching the crop on stage 2 and the report widens matches: "café" lists every coffee farm] → intended (decided with the user); the placeholders keep saying "polígono o productor" (non-goal).

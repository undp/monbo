## Context

Third of five changes. It follows `layer-texts-contract`, which removed `resolution`,
`contentDate` and `publishDate` from `MapData`, and `layer-texts-migration`, which leaves every
alias as the acronym. User decisions that apply here:

- 1: show "<acronym> <startYear>–<endYear>" everywhere.
- 5: "GFW 2021–2023"; "GFW 2023" when both dates fall in one year; the acronym alone when the start
  or the end is missing, or there is no period.
- 9(a): a tooltip with the full text, only where the text is really cut.
- Accepted: the resolution comes from `pixelSize` with the language's decimal separator; the
  Excel/GeoJSON headers use the composed alias.

Code as it is today:

- `layerLabel(map, style)` (`src/utils/layerLabel.ts:6-15`) is "name (alias)" in full, and the alias
  in short. `shortResolution` (`:17-26`) parses the free-text resolution.
- Callers of `layerLabel`:
  - results table headers (`LayerResultsTable.tsx:205-206`);
  - map selector (`ResultsMapSelector.tsx:53`);
  - report farm list (`ReportFarmList.tsx:53`);
  - export headers (`layerCategories.ts:89-100`, through `categoryLayerName`, whose `Pick` is
    `"id" | "name" | "alias"`);
  - details modal chips (`MapsDetailsModal.tsx:105`);
  - picker (`LayerCategoryPicker.tsx:199`);
  - PDF (`report/sections.tsx:379, 936, 985`).
- `coveragePeriod` (`src/utils/layerCatalog.ts:49-59`):
  - the kinds `range`, `from`, `until` and `unreported`;
  - `content` falls back to `contentDate` (`:58`);
  - `yearOf` (`:41-42`) takes the year of an ISO date;
  - `coveragePeriodText` formats a range with `common:coveragePeriod:range` = "{{start}}–{{end}}" in
    es and en.
- `useSelectedMap` (`src/hooks/useSelectedMapName.tsx:17-27`) returns the raw `alias` and
  `contentDate`. `FarmDetails.tsx:42, 80` prints the alias in "Resultado de la capa (<alias>):",
  and `MapView.tsx:44-52, 271-285` passes `contentDate` to `coveragePeriod`.
- `LAYER_TEXT_KEYS` (`src/utils/layerTexts.ts:4-14`) lists `resolution`, `contentDate` and
  `publishDate`.
- In the picker (`LayerCategoryPicker.tsx`):
  - `ResolutionTag` (`:55-59`) shortens the free text;
  - the origin line (`:200-202`) is the source, or else the alias when it differs from the name;
  - the origin line is clamped to two lines with a native `title` (`:245-261`);
  - the tags render at `:262-283`.
- Methodology table (`src/components/page/documentation/LayerTable.tsx`):
  - columns at `:8`;
  - the name cell's detail is the raw alias (`:28`);
  - the period cell's detail is `contentDate` (`:29-35`);
  - other columns read `map[column]` (`:37`).
- `formatNumber(value, decimals, language)` (`src/utils/numbers.ts:72-83`) formats with the
  language's separators.
- Tests: `layerLabel.test.ts:1-48`, `layerCatalog.test.ts:106-120` (content date),
  `useSelectedMapName.test.tsx:20, 47, 63`, `LayerCategoryPicker.test.tsx:8-20, 104-111`,
  `MethodologyDocument.test.tsx:63-71, 330-355`. `makeMap` (`src/test/factories.ts:113-137`) and
  `makeAdminLayer` (`:240-270`) hold the removed keys.

## Goals / Non-Goals

**Goals:**

- One label per layer, everywhere, with the same years as its coverage period.
- The resolution from the pixel size.
- A cut source that can be read whole.

**Non-Goals:**

- The details modal and the PDF's layer fields and empty values (next changes).
- The admin.

## Decisions

### 1. The years come from `layerCatalog`, the label from `layerLabel`

In `layerCatalog.ts`, next to `yearOf`:

```ts
/** The years a layer's coverage dates span ("2021–2023", "2023" in one year), or null unless both are known. */
export const coverageYears = (map: Pick<MapData, "periodStart" | "periodEnd">): string | null => {
  const start = yearOf(map.periodStart);
  const end = yearOf(map.periodEnd);
  if (!start || !end) return null;
  return start === end ? start : `${start}–${end}`;
};
```

The last line is exact, with an en dash. `coveragePeriod` loses the `content` kind:
`Pick<MapData, "periodStart" | "periodEnd" | "baseline" | "comparedAgainst">`, and it ends with the
existing line `  if (map.baseline !== null || map.comparedAgainst !== null) return { kind: "unreported" };`
(unchanged, exact) followed by `return { kind: "none" };`. `coveragePeriodText` loses
`case "content"`.

In `layerLabel.ts`:

```ts
type LayerName = Pick<MapData, "id" | "name" | "alias" | "periodStart" | "periodEnd">;

export const layerLabel = (map: LayerName, style: "full" | "short" = "full"): string => {
  const name = map.name?.trim();
  const alias = map.alias?.trim();
  const years = alias ? coverageYears(map) : null;
  const shortName = alias && years ? `${alias} ${years}` : alias;
  if (style === "short") return shortName || name || String(map.id);
  if (name && alias && name !== alias) return `${name} (${shortName})`;
  return shortName || name || String(map.id);
};
```

The `const shortName = …` line is exact. A layer whose name equals its alias reads "TMF 2021–2023"
in full, so the years are never lost. **Rejected:**

- Composing in the API: it would need a new contract field, and the period logic already lives in
  the web.
- Using `t("common:coveragePeriod:range")`: `layerLabel` has no `t`, and the dash is the same in
  both languages.

### 2. Resolution from the pixel size

`layerLabel.ts` replaces `shortResolution` with:

```ts
/** "30 × 30 m" from a pixel size in meters, with the language's decimal separator; null if invalid. */
export const resolutionText = (pixelSize: number, language: string): string | null => {
  if (!Number.isFinite(pixelSize) || pixelSize <= 0) return null;
  const size = formatNumber(pixelSize, 2, language);
  return `${size} × ${size} m`;
};
```

The `return` line is exact.

### 3. Callers

- `layerCategories.ts:90`: the `Pick` adds `"periodStart" | "periodEnd"`.
- `useSelectedMapName.tsx`: `alias: selectedMap ? layerLabel(selectedMap, "short") : "",` (exact),
  and `contentDate` is removed. `FarmDetails` then reads "(GFW 2021–2023)".
- `MapView.tsx`: drop `contentDate` from the destructuring and from the `coveragePeriod` call.
- `layerTexts.ts`: remove `resolution`, `contentDate` and `publishDate` from `LAYER_TEXT_KEYS` and
  `layerTextsOf`.
- `LayerTable.tsx`:
  - name cell: `{ main: map.name ?? null, detail: map.alias ? layerLabel(map, "short") : null, strong: true, nowrapDetail: true }`;
  - period cell: `{ main: coveragePeriodText(period, t, "cell"), nowrap: isYears }`, with no
    detail;
  - a `case "resolution":` returning `return { main: resolutionText(map.pixelSize, i18n.language) };`
    (exact), with `i18n` from `useTranslation`.
- `factories.ts`: drop the three keys from `makeMap` and from both languages of `makeAdminLayer`'s
  attributes. `makeAdminLayer`'s alias stays "IDEAM 2020-2023" here: eleven admin assertions read
  it, and `admin-layer-form-single-period` changes it together with them.

### 4. Picker: resolution tag and cut source

- The resolution tag is `<Tag>{resolution}</Tag>` with
  `const resolution = resolutionText(layer.pixelSize, i18n.language);` (exact), and has no tooltip.
  `ResolutionTag` and the `shortResolution` import go.
- The origin line is `layer.source?.trim() || (shortName !== name ? shortName : null)`, with
  `shortName = layerLabel(layer, "short")`.
- New hook `src/hooks/useIsClamped.ts` (one hook per file):

  ```ts
  /** Whether an element's text is cut by its line clamp, re-measured on resize. */
  export const useIsClamped = <T extends HTMLElement>(text: string) => {
    const ref = useRef<T>(null);
    const [clamped, setClamped] = useState(false);
    useLayoutEffect(() => {
      const element = ref.current;
      if (!element) return;
      const measure = () => setClamped(element.scrollHeight > element.clientHeight + 1);
      measure();
      if (typeof ResizeObserver === "undefined") return;
      const observer = new ResizeObserver(measure);
      observer.observe(element);
      return () => observer.disconnect();
    }, [text]);
    return { ref, clamped };
  };
  ```

  The `const measure = …` line is exact.
- A small `ClampedSource` component in the picker file renders the clamped `span` (no native
  `title`) and wraps it in an MUI `Tooltip title={text}` only when `clamped`. The span gets
  `tabIndex={0}` when clamped, so the tooltip is reachable by keyboard. Clicking it still toggles the
  checkbox (it is inside the card's `<label>`), as today.

**Rejected:**

- "Ver más" (user's 9(a); a button inside the `<label>` would toggle the checkbox).
- An always-on tooltip (the review asked for it only where text is cut).

### 5. File count

17 files. Two of them only drop removed keys from fixtures (`factories.ts`,
`LayerResultsTable.test.tsx` gets one new test). Splitting the label from its callers would leave
the web half-labelled between commits of the same PR.

## Data shape / API contract

N/A: no contract change here (it was `layer-texts-contract`). Cross-stack wiring: the web reads
`alias`, `periodStart`, `periodEnd` and `pixelSize` from `GET /maps`, unchanged.

## Hazards (Step 2b)

| File | Failure mode | Evidence |
|---|---|---|
| `src/utils/layerLabel.ts` | A label with years must not break the export header names or their uniqueness (two MAATE layers differ only by years) | `layerCategories.ts:89-100`; `docs/excel_integration:67` |
| `src/utils/layerCatalog.ts` | `coveragePeriodText` has forms (cell/standalone/labelled) the map, picker and PDF rely on; only the `content` kind goes | `:61-97`; #217 |
| `src/utils/layerTexts.ts` | `withLayerTexts` compares every key to decide whether texts changed; a removed key must go from both the list and `layerTextsOf`, or the report thinks texts always differ | `:30-34`; `1bf0355f` |
| `src/hooks/useSelectedMapName.tsx` | `FarmDetails` and `MapView` read it; the alias must stay a string ("" when no layer) | `FarmDetails.tsx:42, 80` |
| `src/components/page/territorialAnalysis/LayerCategoryPicker.tsx` | The card is a `<label>`: a focusable or clickable element inside must not break the checkbox; text sizes only from the type scale | `:204-223`; `config/typeScale.test.ts`; #208 |
| `src/hooks/useIsClamped.ts` | jsdom has no layout and may lack `ResizeObserver`: guard it, so tests don't crash | `src/test/` setup |
| `src/components/page/documentation/LayerTable.tsx` | One DOM serves the table and the phone cards (`data-label`); a cell must keep returning `LayerCellText` | `:17-20, 108-118` |
| `src/test/factories.ts` | Shared by every web test; extra keys fail `tsc` once the schema drops them | `:113-137, 240-270` |

## Risks / Trade-offs

- [A share that still has aliases with years shows "GFW 2020-2023 2021–2023"] → the migration runs
  before the deploy (`layer-texts-migration`, "Before and after merging").
- [`tsc` fails between this commit and the later changes: `report/sections.tsx`, `MapsDetailsModal.tsx`
  and the admin still read removed fields] → expected. Only the batch's final tree must be green.

## Signal tracing

N/A: no signal is introduced.

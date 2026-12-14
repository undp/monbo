## Context

The stage 1 and stage 2 upload pages share `FarmsUploadStep` (`components/page/uploadData/FarmsUploadStep.tsx`, rendered with `variant="page"` by `PolygonsValidationUploadDataPageContent.tsx:250` and `TerritorialAnalysisUploadDataPageContent.tsx:174`). Its list of sources lives in `useUploadSources` (`components/page/uploadData/useUploadSources.ts`), the rules in `utils/uploadSources.ts`.

Today (all paths under `apps/web/src/`):

- `useUploadSources.ts:56-63` `notifyErrors` sends each of a source's errors, labelled, to `notifyUploadErrors` (`utils/uploadErrors.ts:9-23`: at most 5 error notices plus "Y N errores más"). It is called when a file is added (`:111`, also for a file `keep` rejects), when an Excel is attached (`:146`) and on every re-read after a country or fields change (`:188-190`). `notifyNotices` (`:66-69`) sends each non-blocking notice as a warning notice (`:112`, `:147`).
- `context/SnackbarContext.tsx:159-164` closes only success and info notices, after `NOTICE_AUTO_CLOSE_MS` (6000, `:14`); `openSnackbar` takes `{ message, type }` (`:28`).
- The upload is all-or-nothing per file: `isUploadable` (`uploadSources.ts:566-567`) needs no error and a row; `uploadSummary` (`:640-650`) already counts only uploadable sources; `canSubmit` (`FarmsUploadStep.tsx:136-137`) needs every source uploadable.
- The method pill (`MethodButton.tsx:104-125`) is always green and reads `loadedCount`; its count is `loadedByMethod` (`FarmsUploadStep.tsx:157-162`), which sums `sourceRows` (`uploadSources.ts:428-429`), whose docstring says "when it can be uploaded" but which does not filter.
- Each problem is a composed string (`utils/rowProblems.ts:5-14`); `sourceErrors` (`uploadSources.ts:512-534`) lists the file's errors first, then the listed rows' problems (other-country first, then row order, `rowProblems.ts:24-29`), then repeated IDs. An Excel's file errors are exactly its missing required columns (`excel.ts:950-955` `fileErrors`, used at `uploadSources.ts:138-140` unless the Excel has no coordinates). An Excel joined to a geo file keeps `loadExcelFileFarmsData`'s whole `errorMessages` (`uploadSources.ts:233-248`), file errors first (`excel.ts:1150`).

User decisions (final): keep all-or-nothing per file and make it visible; at most one notice per file added, closing by itself; none on a re-read; panel lines use the existing texts, file-level first; the pill is feminine ("5 cargadas", "0 de 5 válidas"); the submit path's notices stay.

## Goals / Non-Goals

**Goals:**
- One self-closing error notice per file added or Excel attached with errors; none on re-read; no warning notices for non-blocking notices.
- The pill counts valid farms and turns to the warning colour when a file of its method is rejected.
- The state helpers change 2 draws: `rowState`, `sourceProblemLines`, `rowCounts`, and the missing-column errors kept apart.

**Non-Goals:**
- The file blocks, the errors panel, the row state column, the template link, the grouping and the removal of Origen (change 2, `upload-file-blocks-and-errors-panel`).
- Scroll, the drop zone summary, the "Quitar todos" confirmation (change 3, `upload-drop-feedback-and-remove-all-confirm`).
- Accepting part of a file (decision: all-or-nothing stays).
- The submit path: an ID in two sources still opens up to 5 notices plus a count (`FarmsUploadStep.tsx:184-191`, `collectUpload` `uploadSources.ts:689-730`).
- Structured problems (row, column, value, fix as fields): the readers (`excel.ts`, `geoFile.ts`, `geoFileJoin.ts`) are unchanged.
- Any API, contract or PDF change; mobile layout.

## Decisions

### 1. `openSnackbar` takes `autoClose`

`SnackbarContextValue.openSnackbar: (params: { message: string; type: SnackbarType; autoClose?: boolean }) => void`. `SnackbarData` gains `autoClose: boolean`, stored as `autoClose: autoClose ?? (type === "success" || type === "info")` in both branches of `openSnackbar` (`SnackbarContext.tsx:63-89`). `CustomSnackbar` takes `autoClose` and its timer effect (`:159-164`) reads, exactly:

```ts
    if (!open) return;
    if (!autoClose) return;
```

with `[open, autoClose]` as dependencies. The role stays by type (`:169`): an error that closes by itself is still `role="alert"`.

*Alternative rejected:* sending the summary as `info`. It would read as information, in blue, for a file that can't be uploaded.

### 2. One summary notice per file added, from `useUploadSources`

In `useUploadSources.ts`:

```ts
  /** One notice for a file listed with errors: how many, in which file. It closes
   * by itself: the list shows them. A geo file only missing its data waits for
   * its Excel, which the list offers. */
  const notifySummary = (source: UploadSource) => {
    const count = sourceErrors(source).length;
    if (count === 0 || isMissingData(source)) return;
    openSnackbar({
      message: t("common:farmsUpload:errorSummary", {
        count,
        name: sourceLabel(source, t),
        interpolation: { escapeValue: false },
      }),
      type: "error",
      autoClose: true,
    });
  };
```

`addSources` (`:103-116`) becomes, inside the `try` after the generation check:

```ts
        if (keep(source)) {
          setSources((current) => [...current, source]);
          notifySummary(source);
        } else notifyErrors(source);
```

so a file `keep` rejects (an Excel without coordinates, `:121-126`) keeps today's labelled, sticky notices through `notifyErrors`, the only feedback it gets. `attach` (`:145-147`) calls `notifySummary(joined);` instead of `notifyErrors` and `notifyNotices`. `notifyNotices` is deleted. The re-read effect's `.then` (`:180-191`) drops the `reread.forEach(... notifyErrors ...)` block and gets, in its place, exactly the comment line

```ts
        // The new reading notifies nothing: the file's block and the footer show it
```

and `notifyErrors` leaves the effect's dependencies. `notifyErrors` stays in the hook's return value for now: "Ver errores" (`FarmsUploadStep.tsx:411`) still calls it until change 2 replaces it with the panel.

The summary names the file with `sourceLabel` (`uploadSources.ts:570-579`), the same label the error lines use.

*Alternatives rejected:* building the summary inside `notifyUploadErrors`, which stays the submit path's cap and gets no new caller; one notice per drop of several files, because the decision is per file.

### 3. State helpers in `utils/uploadSources.ts`

- `ExcelSource.missingColumnErrors: string[]`: the file errors that are a required column the file lacks. `readExcelSource` sets `missingColumnErrors: hasNoCoordinates ? [] : fileErrors,`. `GeoSource.excel` gains the same field: `attachExcel` destructures `fileErrors` from `loadExcelFileFarmsData` too and sets, in the rejection branch, `missingColumnErrors: rowsWithCoordinates > 0 ? [] : fileErrors,`, and `missingColumnErrors: [],` in the joined branch (a join only happens without errors). `rereadSources` keeps them through the new reads. The field is required, so the test fixtures that build an `ExcelSource` get `missingColumnErrors: []`.
- `ProblemLine` and `sourceProblemLines`:

  ```ts
  /** One problem of a source, for its errors panel: the text, and the template that
   * fixes it when it is a required column the file lacks. */
  export interface ProblemLine {
    text: string;
    template: CountryFile | null;
  }

  /** The source's problems, one line each, in `sourceErrors`' order: the file's own
   * first, then its rows' in order. */
  export const sourceProblemLines = (source: UploadSource): ProblemLine[] => {
    const missingColumns =
      source.kind === "excel"
        ? source.missingColumnErrors
        : source.kind === "geo"
          ? (source.excel?.missingColumnErrors ?? [])
          : [];
    const template: CountryFile = source.kind === "excel" ? "template" : "templateGeo";
    return sourceErrors(source).map((text) => ({
      text,
      template: missingColumns.includes(text) ? template : null,
    }));
  };
  ```

  `CountryFile` is imported as a type from `@/utils/countryFiles` (`countryFiles.ts:25-31`; that module does not import `uploadSources`).
- `RowState` and `rowState`:

  ```ts
  /** A listed row's state: valid, with a problem of its own, or left out because its
   * file can't be uploaded (a file with any error uploads none of its farms). */
  export type RowState = "valid" | "error" | "excluded";

  export const rowState = (source: UploadSource, index: number): RowState =>
    rowMark(source, index) ? "error" : isUploadable(source) ? "valid" : "excluded";
  ```

  `index` is the row's position among the rows its source read, as `rowMark` (`:407`) takes it, never its position in the list (deleted rows, #275).
- `rowCounts`:

  ```ts
  /** The farms the sources list, and those of the sources that can be uploaded. */
  export const rowCounts = (sources: UploadSource[]) => ({
    listed: sum(sources.map((source) => sourceRows(source).length)),
    valid: sum(sources.filter(isUploadable).map((source) => sourceRows(source).length)),
  });
  ```

  (`sum` from `lodash`, as `FarmsUploadStep.tsx:22` uses it.)
- `sourceRows`' docstring is corrected: every farm of the source left in the list, whether or not the source can be uploaded; `uploadSummary` and `rowCounts` keep the uploadable ones.

### 4. The pill

`FarmsUploadStep.tsx:157-162` becomes `const countsByMethod = (key: Method) => rowCounts(sources.filter((source) => methodOf(source) === key));`, and each `MethodButton` gets `loaded={counts.listed}` and `valid={counts.valid}`. `MethodButton` gains `valid: number` (documented: farms of this method's uploadable sources) and, before the return, exactly:

```ts
  const rejected = valid < loaded;
```

The pill (`:104-125`) keeps its shape; its colours become `color: rejected ? FLOW_COLORS.warn : FLOW_COLORS.ok` and `backgroundColor: rejected ? FLOW_COLORS.warnBackground : FLOW_COLORS.okBackground` (`flowStyles.ts:39-41`: warn text is 6.00:1 on its background), and its text `rejected ? t("common:farmsUpload:validOfLoaded", { valid, count: loaded }) : t("common:farmsUpload:loadedCount", { count: loaded })`.

### 5. Texts

`locales/es/common.json` and `locales/en/common.json`, under `farmsUpload`:

| key | es | en |
|---|---|---|
| `loadedCount_one` / `_other` (changed) | `{{count}} cargada` / `{{count}} cargadas` | unchanged: `{{count}} loaded` |
| `validOfLoaded_one` / `_other` (new) | `{{valid}} de {{count}} válida` / `{{valid}} de {{count}} válidas` | `{{valid}} of {{count}} valid` (both) |
| `errorSummary_one` / `_other` (new) | `{{count}} error en {{name}}` / `{{count}} errores en {{name}}` | `{{count}} error in {{name}}` / `{{count}} errors in {{name}}` |

### Data shape

`ExcelSource` and `GeoSource.excel` gain `missingColumnErrors: string[]`. Both live only in the browser, in memory (`uploadSources` is kept by `useKeptState`, a module variable, `DataContext.tsx:266-271`, `:298-304`, `:349-352`), and are never sent: `collectUpload` sends rows only. A reload drops the list by design, so no stored shape migrates.

### API contract

N/A: no route, request or response changes.

### Cross-stack wiring

N/A: web only.

## Signal trace

- **The summary notice.** Emitter: `useUploadSources.notifySummary`, when a file is listed or an Excel attached with errors. Consumer: the user, who reads it and finds the file in the list (change 2 shows the errors there). State change: none in the list; the notice closes by itself after 6 s. External record: N/A, browser only (no usage event carries it).
- **`RowState` and `ProblemLine`.** Emitter: `utils/uploadSources.ts`. Consumer: change 2's `FarmRowsTable` (state column, tint, dimming) and the errors panel and file header (lines and template link); this change tests them directly. State change: none; derived on every render from the source. External record: N/A.
- **The pill's warning.** Emitter: `MethodButton` from `rowCounts`. Consumer: the user. State change: none. External record: N/A.

## Hazards (Step 2b)

| File | Failure mode | Evidence |
|---|---|---|
| `utils/uploadSources.ts` | Row problems and states are keyed by the row's position in its source's read rows; using the list position marks the wrong row after a delete. | `uploadSources.ts:36-39`, `:404-407`; #275 (991ec881), #187 (8cf336da), 5a36d99b |
| `components/page/uploadData/useUploadSources.ts` | A read that ends after the country changed, or after the flow started over, must not list or notify; the re-read effect must not loop. | `useUploadSources.ts:85-117`, `:165-205`; #256 (bdb7ded8), #275 |
| `context/SnackbarContext.tsx` | The timer must not restart on every render (`closeRef`), and the role must stay by type for screen readers. | `SnackbarContext.tsx:153-169`; #160 (3974f4ec), #208 (0723bce3) |
| `utils/uploadErrors.ts` (not touched) | 1000 notices at once froze the page; the submit path keeps its cap. | `uploadErrors.ts:4-6`; #79 (9b734f37) |
| `components/page/uploadData/MethodButton.tsx` | The pill sits inside a `role="radio"`: its text is part of the radio's name, which tests query by regex. | `MethodButton.tsx:29-33`; #280 (5062aefe) |
| `components/page/uploadData/FarmsUploadStep.tsx` | Shared by both stages' upload pages; `canSubmit` and the footer reason must not change. | `FarmsUploadStep.tsx:136-145`; #280 |
| `locales/{es,en}/common.json` | A key in one locale only fails `locales.test.ts`; Spanish says "parcela" (#278). | `locales/locales.test.ts`; #278 (bc828840) |

## Risks / Trade-offs

- [A user who misses the 6 s notice doesn't see the errors] → the file's block shows them (change 2), and the footer says "N fuentes con problemas" and keeps the button off.
- [A re-read silently turns a file rejected] → the footer reason and the block change; the user chose no notice.
- [`missingColumnErrors` matched by text] → the texts come from the same `fileErrors` array the errors are built from, so equal strings are the same errors; a row error never equals a missing-column text (different keys).

## Migration Plan

None: a browser-only UI change, deployed with the web. Rollback is a revert.

## Open Questions

None.

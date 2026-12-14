## Context

All paths are under `apps/web/src/`. This is change 4 of the batch of PR #282, after `upload-file-state-and-error-summary`, `upload-file-blocks-and-errors-panel` and `upload-drop-feedback-and-remove-all-confirm` (archived as `openspec/changes/archive/2026-12-14-upload-*`). It starts from their code: `lastDrop`, `remember`, `dropSummary` and `DropSummary` in `FarmsUploadStep.tsx`, and `addSources` returning the listed keys.

How it works today:

- `readExcelSource` (`utils/uploadSources.ts:121-158`) marks an Excel whose farms all lack coordinates (`hasNoCoordinates`, `:133-134`) with `withoutCoordinates: true` (`:149`) and puts the long `common:farmsUpload:excelWithoutCoordinates` text in `errorMessages` (`:144-146`).
- `addExcelFiles` (`components/page/uploadData/useUploadSources.ts:132-139`) passes `addSources` a `keep` that leaves such a source out. `addSources` (`:107-130`) then calls `notifyErrors` (`:124`), which goes through `notifyUploadErrors` (`:55-62`, `utils/uploadErrors.ts:9-23`). That opens one error notice per message, without `autoClose`, so it stays until closed.
- `addSources` resolves to the listed keys only (`:112`, `:129`). `FarmsUploadStep` hands them to `remember("excel")` (`FarmsUploadStep.tsx:291`, `:199-201`), so the step never learns which files were left out.
- Method 3 holds its two files in `pairGeo` and `pairExcel` (`FarmsUploadStep.tsx:155-157`). `choosePairFile` (`:227-238`) lists the pair as soon as both are there, and otherwise keeps the one it got. The panel then reads `waitingGeo` or `waitingExcel` (`:345-352`). `PairDropZone` shows a chosen file as a chip (`PairDropZone.tsx:30-55`).
- The method is local state (`FarmsUploadStep.tsx:149`). The methods are `role="radio"` buttons (`MethodButton.tsx:35-37`) inside the `groupRef` radiogroup (`FarmsUploadStep.tsx:386-390`), and the arrow keys move focus with `groupRef.current?.querySelectorAll<HTMLElement>('[role="radio"]')[next]?.focus()` (`:381`).
- The flow look of `DropZone` draws `summary` inside the root that carries `getRootProps()` (`components/reusable/DropZone.tsx:81-84`, `:139`).

## Goals / Non-Goals

**Goals:**

- An Excel without coordinates on method 1 stays out of the list. Under method 1's drop zone, a line names the file, with a button that takes it to method 3's Excel zone.
- Its notice becomes short, names the file and closes by itself after 6 seconds.

**Non-Goals:** the proposal's Non-goals. Method 3's join, the API and `docs/` don't change. `docs/architecture.md:223` still lists "an Excel without coordinates" among the whole-file problems; the `documenter` fixes it over the settled batch.

## Decisions

### 1. `addExcelFiles` returns the files it left out

`addSources` (`useUploadSources.ts:107-130`) collects the sources its `keep` refused into `leftOut` and resolves to `{ added, leftOut }`. It no longer notifies them.

`addExcelFiles` keeps only the Excel sources of `leftOut`, notifies each one (Decision 2) and resolves to `{ added, withoutCoordinates }`, where `withoutCoordinates: File[]` holds their `file` objects.

`addGeoFiles` and `addGeoFileWithExcel` keep resolving to `string[]`: they take `.added`. Their `keep` is the default `() => true`, so their `leftOut` is always empty.

The generation check `if (readFlowGeneration() !== generation) continue;` (`:119`) stays before `keep`. A file whose read ends after the flow started over is not listed, not notified and not returned.

`notifyErrors` (`:55-62`) loses its only caller (`:124`) and is deleted, together with the `notifyUploadErrors` import (`:7`). `FarmsUploadStep.tsx:38` keeps its own import for the step's button.

These lines must be written exactly, since the tests' mutants target them:

- `return { added, withoutCoordinates: withoutCoordinates.map(({ file }) => file) };`

The hook's local filtered array is named `withoutCoordinates`, and it is an `ExcelSource[]` (import the type from `@/utils/uploadSources`).

*Rejected:* an `onLeftOut` callback prop on the hook. It would split one drop's result between a promise and a callback. *Rejected:* listing the source with a special state. The user decided it stays out of the list.

### 2. One notice helper for "what the page shows next to it"

The hook gets one helper, written exactly:

```ts
  /** An error notice about what the page already shows next to it: it closes by itself. */
  const notifyShown = (message: string) =>
    openSnackbar({ message, type: "error", autoClose: true });
```

- `notifySummary` (`:67-79`) calls `notifyShown(t("common:farmsUpload:errorSummary", …))` instead of its own `openSnackbar`.
- `addExcelFiles` calls `notifyShown(t("common:farmsUpload:excelWithoutCoordinates", { name, ...AS_TEXT }))` once per file left out. `AS_TEXT` comes from `@/utils/asText`.

After this change, `autoClose: true` appears exactly once in the file. Both notices fit the single exception of interface-style's "Notices close on their own and stay clear of the footer". The type stays `"error"`: a `"warning"` must stay until closed under that same requirement, and the user asked for a notice like the error summary. `autoClose` uses `NOTICE_AUTO_CLOSE_MS` (`context/SnackbarContext.tsx:14`, `:28-32`).

### 3. The source's own message becomes the short one

`readExcelSource` (`utils/uploadSources.ts:144-146`) puts `t("common:farmsUpload:excelWithoutCoordinates", { name: file.name, ...AS_TEXT })` in `errorMessages`. Such a source is never listed from method 1, but `rereadSources` reads every listed Excel again (`:336-341`), so the message stays as a safety net that keeps a source like this from ever being uploadable. Rewrite the comments at `:58` and `:118-120`: the step offers option 3.

### 4. The line sits under the drop zone, outside it

Method 1's control becomes a column, like method 3's (`FarmsUploadStep.tsx:317`): `<Box sx={{ display: "flex", flexDirection: "column", gap: 1, flexGrow: 1 }}>` holding the `DropZone` and then one `WithoutCoordinatesLine` per file of `excelWithoutCoordinates`, keyed by index.

`WithoutCoordinatesLine` is a module-local component, written next to `DropSummary` (`:94-115`):

- a `Box` with `role="status"`, flex, `alignItems: "center"`, `justifyContent: "center"`, `flexWrap: "wrap"`, `gap: 0.75`, `fontSize: 14`, `fontWeight: 700`, `wordBreak: "break-word"` and `color: FLOW_COLORS.warn`;
- `WarningAmberRoundedIcon` with `aria-hidden` and `sx={{ fontSize: 20 }}`;
- the text `t("common:farmsUpload:cards:excel:withoutCoordinates", { name, ...AS_TEXT })`;
- a MUI `Button` with `size="small"`, `variant="text"` and `disabled={disabled}`, labelled `t("common:farmsUpload:cards:excel:useInGeoExcel")`.

Only sizes on the type scale are used (14, 20).

*Rejected:* passing the line through `DropZone`'s `summary`. That node sits inside the element with `getRootProps()` (`DropZone.tsx:84`, `:139`), so a click on the button would bubble up and open the file picker. It would also put a button inside the drop zone's own focusable element.

### 5. The button: `moveToGeoExcel`

New state: `const [excelWithoutCoordinates, setExcelWithoutCoordinates] = useState<File[]>([]);`

Method 1's `onDrop` becomes:

```tsx
onDrop={(files) =>
  void upload.addExcelFiles(files).then(({ added, withoutCoordinates }) => {
    remember("excel")(added);
    setExcelWithoutCoordinates(withoutCoordinates);
  })
}
```

The handler, written exactly. It must not start with `use`: eslint-config-next's `react-hooks/rules-of-hooks` (`apps/web/eslint.config.mjs:1`, `:12`) would treat `useInGeoExcel` as a hook called in a callback.

```tsx
  /** Takes an Excel without coordinates from method 1 to method 3's Excel zone. */
  const moveToGeoExcel = (moved: File) => {
    setExcelWithoutCoordinates((current) => current.filter((item) => item !== moved));
    setMethod("geoExcel");
    groupRef.current
      ?.querySelectorAll<HTMLElement>('[role="radio"]')
      [METHODS.findIndex(({ key }) => key === "geoExcel")]?.focus();
    choosePairFile("excel", moved);
  };
```

- Going through `choosePairFile` (`:227-238`) gives the spec's three cases for free. With no geo file, the Excel waits and `waitingGeo` shows (`:345-352`). With a geo file, the pair is listed and `remember("geoExcel")` summarizes it. An Excel already waiting is replaced, since `choosePairFile` overwrites `excel`.
- The focus goes to method 3's radio because the button unmounts with method 1's control: focus would otherwise fall back to `document.body`.

These lines must be written exactly: `setExcelWithoutCoordinates(withoutCoordinates);`, `setMethod("geoExcel");`, `choosePairFile("excel", moved);` and `setExcelWithoutCoordinates((current) => current.filter((item) => item !== moved));`.

### 6. How long the line lives (assumptions, decided by default)

| Case | Default | Why |
|---|---|---|
| Next drop on method 1 | Replaces the lines with that drop's (none if it left none out) | Same rule as the drop summary ("SHALL be replaced by the next drop's"). |
| Another method selected | Hidden, and back when method 1 is selected again | The line is part of method 1's control, like `dropSummary("excel")`. Changing method doesn't clear `lastDrop` either. |
| Button pressed | Removes only that file's line | The other files can still be moved later. |
| Several files left out | One line and one button per file | Method 3 takes one Excel, so each file gets its own choice. |
| Method 3 already has an Excel | The moved file replaces it | The user explicitly asked for this file there, and the chip lets them undo it. |
| Method 3 already has its geo file | The pair is listed at once | Same as dropping both files on method 3. |
| A geo file dropped on method 1 | Rejected by type before `onDrop`, so the lines don't change | `DropZone` returns before `onDrop` when there are rejections (`DropZone.tsx:53-69`). |
| "Quitar todos" | The lines stay | They describe a file outside the list. `removeAll` only empties the sources (`useUploadSources.ts:219`) and doesn't touch the step's state. |
| Step `disabled` | The button is disabled | Same as the drop zones. |

### 7. Texts

| Key | es | en |
|---|---|---|
| `common:farmsUpload:excelWithoutCoordinates` (replaces the long text) | `{{name}} no tiene coordenadas` | `{{name}} has no coordinates` |
| `common:farmsUpload:cards:excel:withoutCoordinates` (new) | `{{name}} no tiene coordenadas.` | `{{name}} has no coordinates.` |
| `common:farmsUpload:cards:excel:useInGeoExcel` (new) | `Usarlo en «Archivo geográfico + Excel»` | `Use it in “Geo file + Excel”` |

The method's name is written into the text, as the neighbouring `wrongType` texts do (`locales/es/common.json:221`, `locales/en/common.json:221`).

### Data shape, API contract, cross-stack wiring

- Data shape: N/A. `ExcelSource` keeps its fields; only the return type of a hook function changes, inside the web.
- API contract: N/A. No route is called or changed.
- Cross-stack wiring: N/A. Nothing reaches the API, an environment variable or a usage event.

### Signal tracing

N/A. This change adds no signal between pipeline stages. `withoutCoordinates` is an in-process return value of the hook, with a single in-process consumer (`FarmsUploadStep`).

## Hazards (Step 2b)

| File | Failure mode | Evidence |
|---|---|---|
| `components/page/uploadData/useUploadSources.ts` | Changing `addSources`' return breaks the drop summary's `remember`, and a left-out file pushed before the generation check would come back after "start over". | `:107-130`, `:119`; d8ba696e made it return keys; test `useUploadSources.test.tsx:608-628`. |
| `components/page/uploadData/FarmsUploadStep.tsx` | A button inside `DropZone`'s root opens the file picker. A handler named `use*` trips `rules-of-hooks`. The control unmounting on a method change drops focus. | `DropZone.tsx:84`, `:139`; `eslint.config.mjs:12`; `FarmsUploadStep.tsx:381`, `:437`. |
| `utils/uploadSources.ts` | `errorMessages` of a source without coordinates is asserted literally in two tests. Emptying it would make such a source uploadable if it were ever listed. | `uploadSources.test.ts:171-180`, `:196-206`; `rereadSources` `:336-341`. |
| `locales/es/common.json`, `locales/en/common.json` | A key in only one locale fails the parity test. | `src/locales/locales.test.ts` (CLAUDE.md, Testing). |
| `components/page/uploadData/useUploadSources.test.tsx` | Two tests assert the old return and the sticky notice. | `:324-338`, `:340-353`. |
| `components/page/uploadData/FarmsUploadStep.test.tsx` | The `uploadState` mock resolves `addExcelFiles` to an array, which the new `.then` destructures. | `:86-98`, `:545`, `:573`, `:584`. |
| `utils/uploadSources.test.ts` | No known hazard beyond the two literal assertions above. | — |

## Risks / Trade-offs

- [The moved Excel replaces one already waiting in method 3] → The chip shows the new name, and the user can remove it and drop the other again.
- [A drop of many Excel files without coordinates shows many lines] → Rare. Each line is one row, and the next drop clears them.
- [The short notice no longer explains what to do] → The line and its button next to the drop zone do. The notice only names the file.

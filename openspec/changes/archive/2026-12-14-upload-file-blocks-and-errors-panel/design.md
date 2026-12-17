## Context

Change 2 of 3. It assumes change 1 (`upload-file-state-and-error-summary`) is in the tree. Change 1 adds `ProblemLine`, `sourceProblemLines`, `RowState` and `rowState` to `utils/uploadSources.ts`, and `missingColumnErrors` to `ExcelSource` and `GeoSource.excel`. It also limits the notices to one summary per file.

Today (paths under `apps/web/src/`):

- `FarmsUploadStep.tsx:385-437`: the list stacks one `FileNotice` per file source (`:406-415`) and then renders **one** `FarmRowsTable` with every source (`:416-420`). "Ver errores" calls `upload.notifyErrors(source)` (`:411`), which opens notices again.
- `FileNotice.tsx:32-147`: a line with the file's name and its count or its first problem (`sourceProblem`, `uploadSources.ts:593-630`). It shows "Ver errores" only when there is more than one error (`:110-118`), plus attach or remove the Excel and "Quitar archivo". `role="alert"` when there is a problem (`:78`).
- `FarmRowsTable.tsx`: 7 columns (`:60`). Origen header at `:135` and cell at `:208-212`. Problem icon and tooltip in the ID cell (`:163-194`, from `rowMark`). Virtualized from `VIRTUALIZE_FROM` = 100 rows over all the rows it gets (`:63`, `:87-100`), `aria-rowcount` when virtualized (`:125`). The table's name is the list title (`:123`).
- The missing column text: `locales/es/common.json` `parseFileError.missingColumn`, "Falta la columna obligatoria «{{column}}». Descarga la plantilla actualizada desde el paso de carga y copia tus datos en ella." It is built in `utils/excel.ts:950-955`.
- The country's generated template downloads through `CountryFileDownloadButton` (`components/reusable/CountryFileDownloadButton.tsx:10-28`, `file: "template" | "templateGeo"`, `hideUnavailable`), which `HowToSteps.tsx:97-105` uses with `HOW_TO_LINK` (`uploadStepStyles.ts:13-27`).
- `useUploadSources.ts` returns `notifyErrors` (`:252`). After change 1, only "Ver errores" and a file `keep` rejects use it.

User decisions: the errors panel lives in each file's block and is collapsible. "Ver errores" toggles it and never fires notices. One line per problem, using the existing text, the file's own problems first and then each row's in order. A row with an error keeps its icon and tooltip and gets a tint. The rows of a rejected file are dimmed and show their state. Rows are grouped by file, Origen is removed, and drawn farms get a group. The missing column carries an inline "Descargar plantilla" in the file's block and panel.

## Goals / Non-Goals

**Goals:**
- One block per file plus a "Dibujo" block, each with its own table.
- An errors panel per file, toggled by "Ver errores (N)", capped at 100 lines.
- The Estado column in place of Origen, with the row tint and the muted excluded rows.
- The missing-column text without "desde el paso de carga", with a "Descargar plantilla" link.
- The file's notices shown in its block.

**Non-Goals:**
- Scroll, drop zone summary and the "Quitar todos" confirmation (change 3).
- Structured problems (separate row, column and value fields): the readers stay unchanged, by decision.
- Origen in the results (`ValidationResultsTable.tsx:370-371`, `polygonValidation.json`), which stays.
- The submit path's notices for an ID in two sources.
- Mobile and tablet layout.

## Decisions

### 1. `SourceBlock`: one block per file, and one for the drawn farms

The new `components/page/uploadData/SourceBlock.tsx` exports `sourceBlockId = (key: string) => \`upload-source-${key}\``. Change 3 uses it to scroll to a block. It also exports `SourceBlock` with these props:

```ts
type SourceBlockProps = {
  onRemoveRow: (source: UploadSource, index: number) => void;
  onEdit: (source: ManualSource) => void;
} & (
  | {
      kind: "file";
      source: Exclude<UploadSource, ManualSource>;
      onRemove: () => void;
      onAttachExcel: () => void;
      onDetachExcel: () => void;
    }
  | { kind: "drawn"; sources: ManualSource[] }
);
```

Its root is a `Box` with `role="group"`, `aria-label` set to the file's name (or `common:farmsUpload:table:drawn`), and `id={sourceBlockId(source.key)}` for a file (`sourceBlockId("drawn")` for the drawing).

- **A file block** holds the `FileNotice` header, then `UploadErrorsPanel` while open, then `FarmRowsTable sources={[source]}` named `t("common:farmsUpload:table:label", { name: source.name, interpolation: { escapeValue: false } })`. The panel's open state is local, `const [errorsOpen, setErrorsOpen] = useState(false);`, and is given to the header with exactly `onToggleErrors={() => setErrorsOpen((open) => !open)}`. The panel id comes from `useId()`. Every hook is called before the `kind` branch.
- **The drawn block** has a neutral header like a valid file's: an edit icon, **"Dibujo"** (`common:farmsUpload:table:drawn`) and `farmCount`. Its table is `FarmRowsTable sources={sources}`, named exactly `t("common:farmsUpload:table:drawnLabel")`.

`FarmsUploadStep.tsx` replaces `:405-420` with one `SourceBlock kind="file"` per `fileSources` entry, in list order and with the handlers it passes today. After them comes `SourceBlock kind="drawn"` with `sources.filter((source): source is ManualSource => source.kind === "manual")` when that is not empty. The gap between blocks is `2`. The "Leyendo…" status stays after the blocks. The submit order does not change: `collectUpload` still follows `sources`.

*Alternative rejected:* one table with a header row per group. It keeps one sticky header but breaks the virtualizer (rows of different heights, with the panel inside the table), and a toggle inside a `td` is clumsy for screen readers. Separate tables keep each file's virtualization as it is.

### 2. `FileNotice` becomes the block's header

Props: `onShowErrors` is removed. It gains `errorsOpen: boolean`, `errorsPanelId: string` and `onToggleErrors: () => void`. Inside the component:

```ts
  const lines = sourceProblemLines(source);
  const headerLine = lines[0]?.text === problem ? lines[0] : null;
  const notices = sourceNotices(source);
```

- The toggle shows when `lines.length > 0`, not `errors.length > 1`. Its text is `errorsOpen ? t("common:farmsUpload:hideErrors") : t("common:farmsUpload:showErrorsCount", { count: lines.length })`. It has `aria-expanded={errorsOpen}` and `aria-controls={errorsOpen ? errorsPanelId : undefined}`, and it keeps the `named(...)` `aria-label` pattern (`:63-68`).
- After the detail text, `{headerLine?.template && (` renders `CountryFileDownloadButton` with `file={headerLine.template}`, `hideUnavailable`, `label={t("common:farmsUpload:downloadTemplate")}`, the `FileDownloadOutlinedIcon` at `fontSize: 16` and `sx={HOW_TO_LINK}`, as `HowToSteps.tsx:97-105` does.
- `notices.map((notice) => ...)` renders one full-width line each (`flexBasis: "100%"`). The line has the `WarningAmberRoundedIcon` and the text in `FLOW_COLORS.warn`, at `fontSize: 14`. Notices don't change the tone or the `role`.
- `errors` and `sourceErrors` are no longer needed in this file. The tone and the `role="alert"` rule stay as they are.

### 3. `UploadErrorsPanel`

The new `components/page/uploadData/UploadErrorsPanel.tsx` exports `MAX_PANEL_LINES = 100` and `UploadErrorsPanel({ id, name, lines })`. It renders a `Box component="ul"` with `id={id}` and `aria-label={t("common:farmsUpload:errorsPanelLabel", { name, interpolation: { escapeValue: false } })}`. Its items are `lines.slice(0, MAX_PANEL_LINES)`, one `li` per line, with the line's text and, when `line.template` is set, the same `CountryFileDownloadButton` as the header. When `lines.length > MAX_PANEL_LINES`, a last `li` reads `t("common:farmsUpload:moreProblems", { count: lines.length - MAX_PANEL_LINES })`. Style: white background, a `FLOW_COLORS.line` border with a 3 px `FLOW_COLORS.bad` left edge, `maxHeight: 280` with `overflowY: "auto"`, and `fontSize: 14` (on the type scale).

*Alternative rejected:* rendering every line. A file can carry thousands of row problems, as the 1000-notice bug of `uploadErrors.ts:4-5` showed.

### 4. `FarmRowsTable`: Estado instead of Origen, the tint and the muted rows

- A new required prop `label: string` becomes the table's `aria-label` (it was the list title at `:123`).
- The header `header("origin")` becomes `header("state")`. The cell at `:208-212` shows `t(\`common:farmsUpload:table:states:${state}\`)` with `whiteSpace: "nowrap"` and the state's colour: `ok` when valid, the mark's tone (`warn` or `bad`) when it has an error, `muted` when excluded. `COLUMNS` stays at 7.
- Per row, exactly:

  ```ts
              const state = rowState(source, index);
              const tint = state === "error" ? ROW_TINT[mark?.tone ?? "bad"] : undefined;
  ```

  with the module constants

  ```ts
  const ROW_TINT = { warn: FLOW_COLORS.warnBackground, bad: FLOW_COLORS.badBackground } as const;
  // An excluded row reads in the muted colour (5.60:1 on white), not with opacity, which falls under AA
  const EXCLUDED_ROW = { "& td, & td *": { color: `${FLOW_COLORS.muted} !important` } } as const;
  ```

  and on the `TableRow`: `sx={{ ...(state === "excluded" ? EXCLUDED_ROW : {}), backgroundColor: tint }}`.
- The virtualizer, the spacer rows and `aria-rowcount` don't change. They now count the block's own rows, so one long file is still virtualized. Many short files are each under 100 rows and are not virtualized.

*Alternative rejected:* `opacity: 0.55` for the excluded rows. On `ink` (`#0b2545`) it gives 3.66:1, under the 4.5:1 that `interface-style` requires for text.

### 5. Texts

In `locales/es/common.json` and `locales/en/common.json`:

| key | es | en |
|---|---|---|
| `parseFileError.missingColumn` (changed) | `Falta la columna obligatoria «{{column}}».` | `The mandatory column "{{column}}" is missing.` |
| `farmsUpload.downloadTemplate` | `Descargar plantilla` | `Download template` |
| `farmsUpload.showErrorsCount_one` / `_other` | `Ver errores ({{count}})` | `Show errors ({{count}})` |
| `farmsUpload.hideErrors` | `Ocultar errores` | `Hide errors` |
| `farmsUpload.errorsPanelLabel` | `Errores de {{name}}` | `Errors in {{name}}` |
| `farmsUpload.moreProblems_one` / `_other` | `Y 1 problema más` / `Y {{count}} problemas más` | `And 1 more problem` / `And {{count}} more problems` |
| `farmsUpload.table.state` | `Estado` | `Status` |
| `farmsUpload.table.states.valid` / `error` / `excluded` | `Válida` / `Con error` / `Excluida` | `Valid` / `Error` / `Excluded` |
| `farmsUpload.table.label` | `Parcelas de {{name}}` | `Farms in {{name}}` |
| `farmsUpload.table.drawnLabel` | `Parcelas dibujadas` | `Drawn farms` |

`farmsUpload.table.origin` and `farmsUpload.showErrors` are removed: nothing else reads them (checked with `grep`: `FarmRowsTable.tsx:135` and `FileNotice.tsx:114-116` only). `polygonValidation.json`'s `origin` stays.

### 6. `useUploadSources` stops exposing `notifyErrors`

`notifyErrors` leaves the returned object (`:252`). It stays inside the hook for a file `keep` rejects (change 1, Decision 2). The test helper `uploadState` (`FarmsUploadStep.test.tsx:85-98`) drops it.

### Data shape

N/A: no new state. The panel's open flag is local to each block and resets when the block remounts, which is acceptable for a disclosure.

### API contract

N/A: web only.

### Cross-stack wiring

N/A.

## Signal trace

- **"Ver errores (N)" / the panel.** Emitter: `FileNotice`'s toggle. Consumer: `SourceBlock`, which renders `UploadErrorsPanel`. State change: the block's local `errorsOpen`, and `aria-expanded`. External record: N/A, browser only.
- **The row state (`rowState`, from change 1).** Emitter: `utils/uploadSources.ts`. Consumer: `FarmRowsTable`'s Estado cell, tint and muted row. State change: none (derived). External record: N/A.
- **`sourceBlockId`.** Emitter: `SourceBlock`'s root `id`. Consumer: change 3's scroll after a drop. State change: none. External record: N/A.

## Hazards (Step 2b)

| File | Failure mode | Evidence |
|---|---|---|
| `components/page/uploadData/FarmRowsTable.tsx` | Long files must stay virtualized, with `aria-rowcount`. Problems are keyed by position in the source, not in the table. | `:60-117`; test `FarmsUploadStep.test.tsx:483-501`; #208 (0723bce3), #187 (8cf336da) |
| `components/page/uploadData/FileNotice.tsx` | No tests today. Its `role="alert"` must stay limited to a file with a problem, or every valid file would be announced. | `:78`; #258 (fa2566a1) |
| `components/page/uploadData/FarmsUploadStep.tsx` | Shared by both stages' upload pages. `canSubmit`, the footer and the submit order must not change. | `:136-145`, `:184-191`; #280 (5062aefe) |
| `components/page/uploadData/useUploadSources.ts` | Removing `notifyErrors` from the return must not drop the notice of an Excel that isn't listed. | change 1 Decision 2; #275 (991ec881) |
| `components/page/uploadData/SourceBlock.tsx`, `UploadErrorsPanel.tsx` (new) | No history. A panel that renders every line would freeze on big files. | `uploadErrors.ts:4-5`; #79 (9b734f37) |
| `locales/{es,en}/common.json` | A key in one locale only fails parity. Removed keys must have no reader left. Spanish "parcela" is feminine. | `locales/locales.test.ts`; #278 (bc828840) |
| `utils/uploadFieldsReader.test.ts`, `utils/uploadSources.test.ts`, `components/page/uploadData/useUploadSources.test.tsx` | They quote the missing-column text verbatim and break when it changes. | `uploadFieldsReader.test.ts:255-256`, `uploadSources.test.ts:163, 299`, `useUploadSources.test.tsx:537` |
| `config/typeScale.test.ts` (guard, not touched) | Any `fontSize` off the six sizes fails it. | CLAUDE.md "Text uses only the six sizes" |

## Risks / Trade-offs

- [Many tables, each with its own header, take more height than one] → each file is a visual unit the design asked for, and a block's long table still scrolls inside a 520 px frame.
- [Many files with fewer than 100 rows each are all in the page] → an unusual load. Per-table virtualization still covers the case it was built for: one file with thousands of farms.
- [The drawn block is always last, while the submit order is the list order] → this changes nothing the user sees after the upload: farms are matched by position in `sources` (`withoutFarmRow`, `uploadSources.ts:453-471`), not by what is on screen.
- [A line's template link needs the country's fields] → `hideUnavailable` hides it when the fields failed, and the header's text still names the column.

## Migration Plan

None. Rollback is a revert.

## Open Questions

None.

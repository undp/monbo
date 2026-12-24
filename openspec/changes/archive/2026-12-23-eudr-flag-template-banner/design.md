## Context

**Template.** `templateColumns` turns a country's fields into `TemplateColumnSpec`s (`apps/web/src/utils/uploadTemplate.ts:13-21`, `:53-118`): one per column of each enabled field, with `mandatory`. `buildUploadTemplate` writes row 1 as the mandatory mark or nothing (`uploadTemplate.ts:152-154`), rows 2–3, and styles every cell through `styleSheetCell(cell, row)` (`uploadTemplate.ts:162-173`). `styleSheetCell` picks the fill and font by row only (`apps/web/src/utils/excelLook.ts:44-58`); its colors come from `MONBO_COLORS` (`apps/web/src/config/colors.ts:6-24`), which already has the pair `leafLight` / `onLeafLight` (`colors.ts:20-21`). The generated Excel examples go through the same builder (`apps/web/src/utils/countryFiles.ts:253-263`).

**Exports.** The results Excel builds its farm columns with `templateColumns` too (`apps/web/src/utils/resultsExport.ts:66-81`), writes its own row 1 from `column.mandatory` (`resultsExport.ts:128-142`), and styles cells through the generic sheet writer, `styleSheetCell(cell, row)` without column information (`apps/web/src/utils/excel.ts:572-576`). Its fallback without fields builds `TemplateColumnSpec` literals (`resultsExport.ts:74-80`).

**Fixtures.** The default template fixtures are read by the template parity test (`apps/web/src/utils/uploadTemplate.test.ts:99-113`), by the exports' parity test (`apps/web/src/utils/resultsExport.test.ts:325-349`, which compares `exportTemplateRows` with the fixture's rows 1–3), by the style test of the end-date column (`apps/web/src/utils/excelTemplates.test.ts:146-177`, which compares column D with column C cell by cell) and as upload inputs elsewhere.

**Upload step.** `FarmsUploadStep` (`apps/web/src/components/page/uploadData/FarmsUploadStep.tsx:173`) renders the list of sources as `list` (`FarmsUploadStep.tsx:551`) in both its variants (`page`, `:666-714`; `embedded`, `:716-753`). It reads the country's fields with `useUploadFields` (`FarmsUploadStep.tsx:183`). A source's rows are `sourceRows` (`apps/web/src/utils/uploadSources.ts:479-480`), and `uploadSummary` counts only the uploadable sources' rows (`uploadSources.ts:739-749`, `isUploadable` at `:617`). The step's warning tone already exists as MUI `Alert severity="warning"` (`apps/web/src/components/page/uploadData/manualFarm/ManualFarmModal.tsx:319-325`). The field-to-column map is `FIELD_COLUMNS` (`apps/web/src/utils/uploadFields.ts:9-31`), and `filled` there is the blank check (`uploadFields.ts:41-44`).

## Goals / Non-Goals

**Goals:** EUDR columns that stand out in the template and its examples; a non-blocking count of the farms without EUDR data in the upload step.

**Non-Goals:** the exports, the report, the readers; the manual form, the geo help and the admin.

## Decisions

### D1. `TemplateColumnSpec` gains `eudr`

`eudr: boolean` on `TemplateColumnSpec`, set in `templateColumns` from `field.eudr` for every column of the field (custom, single-column and multi-column alike; `documents` and `id`/`area` get `false` from the API). The exports' fallback literal sets `eudr: false`.

### D2. Row 1 joins the marks

In `buildUploadTemplate`:

```ts
const eudrMark = t("common:uploadTemplate:eudr", { lng: language });
const markOf = (column: TemplateColumnSpec) =>
  [column.mandatory ? mark : null, column.eudr ? eudrMark : null]
    .filter(Boolean).join(" · ") || null;
sheet.addRow(columns.map(markOf));
```

`common:uploadTemplate:eudr` is "EUDR" in both locales. Row 1 is never read (`docs/maps.md`, "Row 3 is never read" and the header reading from row 2), so the change has no effect on uploads.

- *Rejected:* a separate row for the EUDR marks. It shifts the example to row 4 and the farms to row 5, and the reader drops row 3 by position.

### D3. The EUDR header color lives in `excelLook.ts`

`styleSheetCell(cell, row, options: { eudr?: boolean } = {})`: on row 2 with `options.eudr`, the fill is `MONBO_COLORS.leafLight` and the font `MONBO_COLORS.onLeafLight`, bold. `buildUploadTemplate` passes `{ eudr: column.eudr }`; the exports' writer (`excel.ts:572-576`) keeps calling it without options, so downloads don't change.

- Color choice: the palette's only pair made for text on a fill, other than the blues, is `leafLight` / `onLeafLight` (6.5:1). Green "reports" in Monbo's rule (`colors.ts:1-5`): the mark reports what the EUDR needs, it doesn't operate anything.
- *Rejected:* `mint` (`#eef7f1`). Next to `blueTint` (`#e8f1fa`) it is hard to tell apart in a spreadsheet.
- *Rejected:* coloring row 1 too. Row 1 is the mandatory band, blue over every column (`interface-style`), and its text already says "EUDR".

### D4. The default fixtures stay; the parity test derives row 1

The fixtures are also the exports' reference (`resultsExport.test.ts:325-349`) and the end-date style evidence (`excelTemplates.test.ts:146-177`). Regenerating them would make the first test compare exports against a template they no longer match, and the second compare a green column C with a blue column D. So:

- the template parity test compares rows 2 and 3 with the fixture as today, and row 1 with the fixture's row 1 where every column in a pinned list `DEFAULT_EUDR_COLUMNS` (`producerName`, `coordinatesFormat`, `geometryType`, `farmCoordinates`, `productionDate`, `productionQuantity`, `productionQuantityUnit`, `cropType`) gets `" · EUDR"` appended;
- the exports' parity test stays unchanged: it becomes the guard that downloads carry no EUDR mark.

- *Rejected:* regenerating the four `.xlsx` fixtures (the orchestrator's initial expectation). It needs a new generator, loses the record of the pre-fields templates and breaks the meaning of the two other tests above.

### D5. `eudrGaps` is pure and lives in `uploadFields.ts`

```ts
export interface EudrGap { field: BuiltinUploadField | CustomUploadField; farms: number }
export const eudrGaps = (
  rows: readonly FarmRow[],
  fields: readonly UploadField[] | null
): { farms: number; gaps: EudrGap[] }
```

- `fields === null` → `{ farms: 0, gaps: [] }`.
- Checked fields: `kind !== "core" && field.eudr` (the API's `eudr` is already false when disabled), in the country's order.
- A builtin is missing in a row when any of `FIELD_COLUMNS[field.id]` is not `filled`; a custom one when `row.attributes?.[field.id]` is not `filled`.
- `farms` counts rows missing at least one; `gaps` keeps only fields with `farms > 0`.

It imports `FarmRow` as a type only, so `uploadFields.ts` stays free of `xlsx`/`exceljs`.

### D6. `EudrGapsBanner` renders it; the step only places it

`components/page/uploadData/EudrGapsBanner.tsx`: props `rows: readonly FarmRow[]`, `fields: readonly UploadField[] | null`. It renders nothing when `farms === 0`, else `<Alert severity="warning" role="status">` with:

- `common:farmsUpload:eudrGaps:summary` (`_one` / `_other`, `count` = farms, `fields` = `"<label> (<n>)"` joined with `", "`, labels in the page language `field.label[es|en]`, interpolated with `AS_TEXT`);
- `common:farmsUpload:eudrGaps:hint`.

`FarmsUploadStep` computes `sources.filter(isUploadable).flatMap(sourceRows)` and renders the banner as the first child of the non-empty `list`, so both variants get it. It doesn't touch `canSubmit`, `footerReason` or the summary.

Copy (proposal for the user's review, i18n only):

| Key | es | en |
|---|---|---|
| `common:uploadTemplate:eudr` | EUDR | EUDR |
| `common:farmsUpload:eudrGaps:summary_one` | {{count}} parcela sin datos necesarios para la EUDR: {{fields}}. | {{count}} farm without data needed for the EUDR: {{fields}}. |
| `common:farmsUpload:eudrGaps:summary_other` | {{count}} parcelas sin datos necesarios para la EUDR: {{fields}}. | {{count}} farms without data needed for the EUDR: {{fields}}. |
| `common:farmsUpload:eudrGaps:hint` | Puedes continuar igual; complétalos si vas a declarar estas parcelas en la debida diligencia EUDR. | You can continue anyway; fill them in if you will declare these farms in the EUDR due diligence. |

- *Rejected:* counting every listed row. A file that can't be uploaded already says what is wrong; counting it twice overstates the warning.
- *Rejected:* a dismiss button. The warning is one line, recomputed as the list changes; dismissing it would hide a new gap.

### Data shape, API contract, cross-stack wiring

N/A: the change consumes `eudr` as `eudr-flag-api` generated it; it adds no route, type or variable.

## Hazards (Step 2b), one entry per touched file

| File | Failure mode | Evidence |
|---|---|---|
| `utils/uploadTemplate.ts` | Long headers were once cut off; the default template must keep rows 2–3 byte for byte; a renamed header needs a reader keyword. Row 1 must stay row 1 (the reader drops row 3 by position). | PR #294 (f9315112); PR #228; `uploadTemplate.test.ts:99-113`; PR #275 |
| `utils/excelLook.ts` | "To change the look, edit that file: no other one sets a color". A style that leaks into the export writer changes every download. | `docs/maps.md`, "Look"; `excel.ts:572-576`; PR #294 |
| `utils/resultsExport.ts` | Its header rows must equal the template fixture's (an export is uploaded again). Only a literal changes here. | `resultsExport.test.ts:325-349` |
| `utils/uploadFields.ts` | It must stay free of heavy imports (template, readers, report). | `uploadFields.ts:1-6`; PRs #255/#256 |
| `components/page/uploadData/FarmsUploadStep.tsx` | Phones: the list and the footer were fitted to 375 px; a long line must wrap, not overflow. A computation on every render must stay cheap. | PR #313 (7de9510c); `FarmsUploadStep.tsx:220-224` |
| `components/page/uploadData/EudrGapsBanner.tsx` (new) | Text sizes outside the six of `typeScale.ts` and any `outline` fail `typeScale.test.ts` and `focusRing.test.tsx`. Use the MUI `Alert` and the theme, no custom font size. | CLAUDE.md, "Text uses only the six sizes", "a component never writes an `outline`" |
| `locales/es/common.json`, `locales/en/common.json` | Translation parity fails on a key in one locale only. | `src/locales/locales.test.ts` |
| `utils/uploadTemplate.test.ts` | The look test pins `blueTint` on every row-2 cell and the parity test pins row 1 to the fixture; both change with the behaviour, never loosened. | `uploadTemplate.test.ts:330-350`, `:99-113` |
| `utils/uploadFields.test.ts`, `FarmsUploadStep.test.tsx`, `EudrGapsBanner.test.tsx` | Tests mock `@/api/*`, never `fetch`; the step's tests build sources by hand (`FarmsUploadStep.test.tsx:33-99`). | CLAUDE.md, "Testing" |

## Risks / Trade-offs

- [The deviation from regenerating the fixtures surprises the orchestrator.] → Stated in the proposal and the deliverable; it keeps three existing tests meaningful.
- [Labels of custom fields may hold characters i18next would escape.] → `AS_TEXT` interpolation, as the step's other messages.
- [A field marked for the EUDR and required never shows in the warning.] → By construction: such farms are refused before they can be uploaded.

## Signal tracing

N/A: no signal between pipeline stages. The banner is UI for the user.

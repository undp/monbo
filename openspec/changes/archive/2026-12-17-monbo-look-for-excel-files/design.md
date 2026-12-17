## Context

Paths are under `apps/web/src/`.

- `buildUploadTemplate` (`utils/uploadTemplate.ts:147-207`) makes the templates and the Excel examples (`utils/countryFiles.ts`). It writes its own colors: row 1 `0B5394`, row 2 `A6C9EB`, the example's text `999999`, black borders (`:120-133`, `:171-203`).
- `generateExcel` (`utils/excel.ts:468`) writes the two results downloads through `hooks/useExcelDownload.tsx`, its only caller. Rows 1 and 2 are bold Calibri, with no fill or border.
- The downloads start with the template's three rows (`exportTemplateRows`, `utils/resultsExport.ts:131`), so a mandatory column has a text in row 1 and any other has an empty one. The columns only a download has are empty in row 1 too.
- Monbo's colors are in `config/colors.ts`.

## Goals / Non-Goals

**Goals:** one look, written once, from Monbo's shared colors.

**Non-Goals:** those of proposal.md.

## Decisions

### D1. `utils/excelLook.ts` holds the look

It exports:

- `argb(hex)`: `"#0d64a0"` → `"FF0D64A0"`;
- `TEMPLATE_ROW_HEIGHTS`: `[16.5, 36.75, 48]`, today's;
- `styleSheetCell(cell, row, mandatory)`: sets the border, the fill and the font of one cell by its row. It never touches the value, the number format or the alignment.

| Row | Fill | Text |
|---|---|---|
| 1, mandatory | `blue` | white, italic |
| 1, other | `blueTint` | — |
| 2 | `blueTint` | `ink`, bold |
| 3 | `pageBackground` | `muted`, italic |
| 4 and below | none | `ink` |

Arial 12 in every row, and thin borders in `fieldLine`. Contrast: white on `blue` 6.27:1, `ink` on `blueTint` 13.48:1, `muted` on `pageBackground` 5.32:1.

It imports `exceljs` as a type only, so it adds nothing to a bundle.

Rejected: green headers. In Monbo blue is what the user operates and green reports a state (`interface-style`, "Blue operates and green reports"); the user chose blue.

### D2. The template

`buildUploadTemplate` calls `styleSheetCell` for every cell down to `TEMPLATE_LAST_ROW`, with `column.mandatory`. The alignments and the dates' `@` format stay in it. `BORDER` and `solidFill` move to the new file.

### D3. The downloads

`generateExcel` takes a cell as mandatory when row 1 has a text in its column. It styles every cell of every sheet across the sheet's widest row, not each row's own length: rows 1 and 3 are shorter than row 2 when the download adds columns (`resultsHeaders`, `utils/resultsExport.ts:264-276`), and their last cells need the tint too. It sets the heights of rows 1 to 3 from `TEMPLATE_ROW_HEIGHTS`, and no longer has its own bold pass. The width, the wrapped text, the heights from row 4 and the merges stay. In a merged range the look is set before the merge, as the alignment is today.

`createWorksheet` (`utils/excel.ts:366`) isn't touched.

## Hazards

| File | Known failure |
|---|---|
| `utils/uploadTemplate.ts` | The end-date column once lost its borders (#228), and a date column without `@` lets Excel turn 05/03 into 3 May. `uploadTemplate.test.ts` guards the format; task 1.3 adds the borders. |
| `utils/excel.ts` | A style set before a merge can be lost; the file's own comment says so (`generateExcel`, "Apply bold formatting AFTER all rows"). Task 2.1 checks rows 1 to 3 of the sheet with merges after writing and reading it back. |
| The reader | Cells with a fill and no value must not read as farms. Today's template already has 940 bordered rows; the upload-again tests cover it. |

The default fixtures in `test/fixtures/upload-templates/` are compared by value, not by style, so they stay as they are.

API contract, data shape: N/A. Signals: none.

## Risks / Trade-offs

- A download of thousands of farms now styles every cell, and the file grows → the same loop already sets each cell's alignment. Task 2.4 measures 5,000 farms before and after.

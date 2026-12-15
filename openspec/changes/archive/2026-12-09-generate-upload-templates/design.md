## Context

- The static files (read on 2026-12-09):
  - main template, 19 columns, sheet `Plantilla`: row 1 "OBLIGATORIO"/"MANDATORY" over producer, production date, quantity, unit, the three coordinate columns and crop type; row 2 the headers; row 3 the examples, in grey italics;
  - option 3 template: the same without the three coordinate columns, ID marked, and its own ID example ("F-001\n(ejemplo: no borrar esta fila)");
  - styles: row 1 fill `FF0B5394` with white italic Arial 12; row 2 fill `FFA6C9EB`, bold Arial 12, vertically centred; row 3 italic Arial 12 in `FF999999`, wrapped; thin black borders on every template cell down to row 940; the production date and end date columns have number format `@` (text) from row 3 down (`apps/web/src/utils/excelTemplates.test.ts:117-164`).
  - Cell T3 of the main template holds a stray `https://www.drive.google.com/` with no header; it is not a column (`resultsExport.ts` cuts it: `:88-99`).
- The fields: `useUploadFields()` returns `{fields, loading, error}` (`apps/web/src/hooks/useUploadFields.ts:10-23`); `fields` is the `GET /fields` list, core, builtin and custom, disabled ones included. `FIELD_COLUMNS` maps each core and builtin field to its template columns (`apps/web/src/utils/uploadFields.ts:9-31`). The default configuration (`apps/web/src/test/fixtures/defaultUploadFields.json`) has the static templates' order, and its single-column labels are their row-2 headers (`openspec/specs/upload-fields/spec.md`, "Default configuration").
- `generateExcel` (`apps/web/src/utils/excel.ts:441-511`) writes plain rows, sets 20 columns to width 30 and bolds rows 1-2. It has no fills, borders or number formats.
- The results export writes farms in `TEMPLATE_COLUMNS` order under the main template's three rows, fetched from the static file (`loadTemplateHeaderRows`, `apps/web/src/utils/resultsExport.ts:89-99`, through `loadTemplateHeaders`, `excel.ts:543-575`).

## Goals / Non-Goals

**Goals:**

- One pure function gives a country's template columns (key, header, example, mandatory, text format) for a variant and a language; one function turns them into the workbook.
- With the default configuration, the generated templates have the static files' rows 1-3, cell for cell, over their columns.
- No code reads the static templates at runtime after this change.

**Non-Goals:** see the proposal.

## Decisions

### 1. Columns come from the fields, with D14's fixed rules

`templateColumns(fields, variant, t, language)` in a new `apps/web/src/utils/uploadTemplate.ts` returns, in the order of `fields`, one entry per column of each **enabled** field:

| Field | Columns | Header (row 2) | Mandatory (row 1) |
|---|---|---|---|
| core, single column (`id`, `producer`, `productionDate`, `productionDateEnd`, `area`, `cropType`) | its `FIELD_COLUMNS` entry | `field.label[language]` | `producer`, `productionDate`, `cropType`; `id` only in the `geo` variant |
| `production` | quantity, unit | `common:uploadTemplate:columns:<column>` | always both |
| `coordinates` | format, type, coordinates; **none in the `geo` variant** | `columns:<column>` | always the three |
| `region`, `association` | one | `field.label[language]` (the admin may rename them) | `field.required` |
| `documents` | the six name/link columns | `columns:<column>` | `field.required` marks only "Enlace documento 1" / "Document link 1": a required `documents` means at least one link (`_is_blank` in `apps/api/app/modules/farms/fields.py:28-31` treats an empty list as empty) |
| custom | one, keyed by its `key` | `field.label[language]` | `field.required` |

`CORE_MANDATORY_COLUMNS` and `mandatoryCoreColumns(variant)` hold D14's rule in code, shared with the reader (`read-excel-by-country-fields`). `field.required` is already the effective flag (false when disabled, `upload-fields` spec "Effective flags of a disabled field").

Alternative rejected: deriving the core marks from `field.required`. The `geo` variant's ID rule isn't in the config, and one constant shared with the reader can't drift from it.

### 2. Fixed headers and examples are i18n keys

`common:uploadTemplate:columns:<column>` and `common:uploadTemplate:examples:<column>` exist for all 19 `TEMPLATE_COLUMNS`, with the static files' exact text (for instance "Tipo Geometría", "Production Quantity", the example's newlines), plus `examples:idGeo` for option 3. The generator uses `columns:` only for the multi-column fields; single-column fields use their label. The export and the reader's missing-column message use `columns:` when they have no field label.

A custom field's example is `field.example?.[language]`; without it, `common:uploadTemplate:hints:<type>`: `text` "Texto"/"Text", `number` "Número"/"Number", `date` "dd/mm/aaaa"/"dd/mm/yyyy", `link` "https://…".

These keys are copy, not configuration: which columns exist, their order and their flags still come only from `GET /fields`, as the `upload-fields` spec requires ("The web SHALL NOT keep its own copy of the default configuration").

### 3. Workbook with exceljs, not `generateExcel`

`buildUploadTemplate(columns, t): Promise<Blob>` writes one sheet (`common:uploadTemplate:sheet`, "Plantilla"/"Template") with the static files' styles: row heights 16.5/36.75/48, the three row styles above, thin black borders on every template cell from row 1 to `TEMPLATE_LAST_ROW = 940`, number format `@` from row 3 to 940 on the date columns (production date, end date and every custom `date` field), and a width per column (`farmCoordinates` wider). `generateExcel` is shared with the results exports and has no fills, borders or formats; changing it would touch CAMPOS-8's files.

`uploadTemplateFileName(country, language, variant)` gives `m1-upload-file-template-<cc>-<lang>.xlsx` or `m1-upload-file-template-geo-<cc>-<lang>.xlsx` (`cc` lowercased).

### 4. The results export stops fetching the template

`loadTemplateHeaderRows` (`resultsExport.ts:89-99`) becomes a synchronous `exportTemplateRows(t, language)`: for each of `TEMPLATE_COLUMNS`, the mark of the `coordinates` variant's core rule, `columns:<column>` and `examples:<column>`. The output is the same as today (the existing export tests keep passing unchanged). Ordering the export by the country's fields stays CAMPOS-8's; this is the minimum for the static files to leave `public/` without breaking the export, and it is noted on the orchestration for CAMPOS-8.

## API contract

N/A: no route changes.

## Data shape

N/A: nothing is stored.

## Cross-stack wiring

N/A: web only.

## Signal tracing

N/A: no stage-to-stage signal.

## Hazards (Step 2b)

- `apps/web/src/utils/uploadTemplate.ts` (new): a date column without the text format lets Excel turn "05/03/2024" into a serial number or a month-first date: the bug fixed in #211 and #228 (`excelTemplates.test.ts:117-164` guards the static files). The new test checks the format on every date column, custom ones included.
- `apps/web/src/utils/resultsExport.ts`: #85 made the export re-uploadable by writing it under the template's headers (`resultsExport.test.ts:264-272`); the header rows must stay identical.
- `apps/web/src/locales/{es,en}/common.json`: a key in one locale only fails `src/locales/locales.test.ts`; Spanish copy uses tú (`openspec/specs/interface-copy/spec.md`).

## Risks / Trade-offs

- [i18n headers drift from what the reader accepts] → a test maps every `columns:` value back through `getHeaderKey` to its own column, in both languages.
- [Generated and static templates drift before the static files become fixtures] → the parity test fails on any difference in rows 1-3.

## Migration Plan

None: without `fields.json` a country gets the default configuration and the generated template equals today's.

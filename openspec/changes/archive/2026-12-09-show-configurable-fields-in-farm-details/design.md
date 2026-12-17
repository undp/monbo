## Context

- `FarmDetails` (`apps/web/src/components/page/territorialAnalysis/FarmDetails.tsx:35-49`) builds a
  fixed `rows` array (producer, ID, area, crop type, layer result) of `{ label, value: string }`
  and renders each as a label/value line keyed by its label (`:74-87`). It is mounted by
  `MapView.tsx:193` for the farm chosen on the map.
- The selected country's upload fields come from `useUploadFields()`
  (`apps/web/src/hooks/useUploadFields.ts:10-23`): `fields` is `null` while loading and after an
  error.
- A field (`apps/web/src/interfaces/UploadField.ts:5-11`) is `core`, `builtin`
  (`region` | `association` | `documents`) or `custom` (`id` = key, `type` `text` | `number` |
  `date` | `link`), each with `enabled` and a `label: { es, en }`
  (`apps/web/src/api/schema.d.ts:969-993`, `:1120-1140`, `:1182-1214`). The API's default
  configuration enables the three builtins (`apps/web/src/test/fixtures/defaultUploadFields.json`).
- `FarmData` carries `region: string | null`, `association: string | null`, `documents:
  { name, url }[]` and `attributes: { [key]: string | number }`
  (`apps/api/app/models/farms.py:70-89`). The API keeps only the non-empty values of the enabled
  custom fields, stores a `date` as `yyyy-mm-dd` and accepts a `link` only when it is `http(s)`
  (`apps/api/app/modules/farms/fields.py:84-116`); it drops disabled builtins
  (`fields.py:80-81`) and checks every document URL is `http(s)`
  (`apps/api/app/modules/farms/validations.py:263-274`).
- Reusable formatters already exist: `formatDeclaredNumber` (`apps/web/src/utils/numbers.ts:90-94`,
  every declared decimal, `es-CL`/`en-US` separators), `formatReportDate`
  (`apps/web/src/utils/dates.ts:16-23`, `d MMM yyyy`, falls back to the raw text for a non-date,
  reads `yyyy-mm-dd` as a local calendar day) and `localizedText`
  (`apps/web/src/utils/localizedText.ts:4-5`).
- The Excel reader keeps a document with a URL and an empty name (`apps/web/src/utils/excel.ts:1075-1079`),
  so a document's name can be `""`.

## Goals / Non-Goals

**Goals:** show the enabled configurable fields that have a value in the farm's detail, in the
country's order and label, formatted by type; keep today's rows unchanged; put the type-aware
formatting in a named util CAMPOS-7 can reuse.

**Non-Goals:** tables, the PDF report, the exports, `inReport`, any API or contract change.

## Decisions

1. **Which fields.** Builtins and custom fields, enabled, with a value; core fields are never
   repeated (they already have rows). Builtin `region`/`association` count as having a value when
   non-blank, `documents` when the list is non-empty, a custom field when `attributes[key]` exists
   and is not a blank string. Iterating the configuration (not `attributes`) gives the order and
   ignores a stale key. *Alternative rejected:* only custom fields — it hides region, association
   and documents, which D14 lists among the configurable fields seen in the farm's detail. (Open
   question at Puerta 1.)
2. **Placement.** After the crop type and before the layer result row, so the farm's own data
   stays together and the result keeps the last, bold line.
3. **Two new utils, outside the component.**
   - `apps/web/src/utils/fieldValues.ts`: `isHttpUrl(text): boolean` (parses with `new URL`,
     protocol `http:`/`https:` and a non-empty host) and
     `formatFieldValue(value: string | number, type: CustomUploadField["type"], language):
     { text: string; href: string | null }`. It reuses `formatDeclaredNumber` and
     `formatReportDate`; a `number` that arrives as a string is shown as written. This is the
     formatter CAMPOS-7 can share.
   - `apps/web/src/utils/farmFieldRows.ts`: `configurableFieldRows(farm, fields, language,
     documentName: (number) => string): { id; label; values: { text; href }[] }[]`. A builtin
     `region`/`association` is text; each document is `{ text: name || documentName(i + 1),
     href: isHttpUrl(url) ? url : null }`. Pure, so it is tested without rendering.
4. **Rendering.** `FarmDetails` maps the result of `configurableFieldRows(farm, fields ?? [],
   i18n.language, (number) => t("territorialAnalysis:farmDetails.document", { number }))` into
   its rows. A value with `href` is an MUI `Link` with `target="_blank"` and
   `rel="noopener noreferrer"`; several values (documents) stack one per line. Row keys become
   stable ids (`producer`, `id`, …, `field:<id>`) instead of labels, because an admin label can
   equal another row's label. The value cell wraps long text (`overflowWrap: "anywhere"`). Only
   `FONT_SIZE`/existing sizes; no new `fontSize`.
5. **i18n.** One new key, `territorialAnalysis:farmDetails.document` = "Documento {{number}}" /
   "Document {{number}}". Field labels come from the configuration, not from locales.

Data shape, API contract, cross-stack wiring: N/A, the change only reads `FarmData` and
`GET /fields` as they are.

Signal tracing: N/A, the change introduces no signal between stages; it is UI rendering only.

## Hazards (per touched file)

- `components/page/territorialAnalysis/FarmDetails.tsx`: rows are keyed by `label` (`:76`); an
  admin label equal to another label would duplicate React keys → stable ids (Decision 4). The
  area sentinel `-1` is already handled by `formatArea` (test `FarmDetails.test.tsx:56-60`); do not
  touch that path. History: #223, #208 (layout), no other known failure.
- `components/page/territorialAnalysis/FarmDetails.test.tsx`: `makeDataContext` defaults
  `uploadFields: null` (`apps/web/src/test/renderWithData.tsx:45`), so existing tests keep the
  loading path; new tests must pass `uploadFields` explicitly.
- `utils/fieldValues.ts` (new): an unchecked `href` is a `javascript:` injection path (the value
  is user-uploaded) → render a link only through `isHttpUrl`. `new Date("2026-03-05")` reads UTC
  midnight and shows the day before west of UTC → reuse `formatReportDate`, which parses
  `yyyy-mm-dd` as a local day (`utils/dates.ts:5-12`).
- `utils/farmFieldRows.ts` (new): no known hazard.
- `locales/es/territorialAnalysis.json`, `locales/en/territorialAnalysis.json`: the parity test
  (`src/locales/locales.test.ts`) fails on a key in only one locale → add to both.

## Risks / Trade-offs

- [With the default configuration, a farm that has a region, association or documents now shows
  them, so its detail differs from today] → intended under Decision 1; the "same as today" check
  is a farm without configurable values. If Puerta 1 picks "only custom fields", Decision 1
  narrows to `kind === "custom"` and that scenario holds for every farm.
- [CAMPOS-7 may land its own formatter first] → if it does before this change merges, this change
  switches to it; the orchestrator coordinates the merge.

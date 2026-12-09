## Context

- The report is built in the browser. `ReportProvider` builds a `Selection` from `DataContext`
  (`apps/web/src/context/ReportContext.tsx:218-286`) and sends it to the PDF worker through
  `render` (`:306-331`), `renderFirstFarm` (`:334-361`) and `startZip` (`:400-408`). The worker
  (`apps/web/src/workers/reportPdf.worker.tsx:74-101`) renders `ReportDocument`
  (`apps/web/src/utils/report.tsx:84-189`), whose `CoverPage` (`utils/report/sections.tsx:184-296`)
  and `FarmSheetPage` (`:386-596`) print the farm data.
- Today:
  - The cover's association line is shown whenever a farm has an association (`sections.tsx:197-216`).
  - The sheet has a fixed grid: ID, producer, crop, production, production date, country / region
    and area (`sections.tsx:445-489`).
  - Then come the coordinates card (`:491-501`) and the documentation card, with "No disponible"
    when the farm has no document (`:503-535`).
- `DataContext` holds the selected country's fields as `uploadFields: UploadField[] | null`
  (`context/DataContext.tsx:111`, `:417`). `null` means not loaded yet or failed.
- Each field (`api/schema.d.ts`, `CoreUploadField` / `BuiltinUploadField` / `CustomUploadField`)
  carries `kind`, `id`, `label: {es, en}`, `enabled` and `inReport`. `inReport` is already false
  for a disabled field. A custom field also carries `type`: `text`, `number`, `date` or `link`.
- `FarmData.attributes` holds only the non-empty values of enabled custom fields: a number as a
  number, a date as `yyyy-mm-dd`, and text or a link as a trimmed string
  (`openspec/specs/upload-fields/spec.md`, "Custom values travel in attributes").
- The API's default labels are the template's headers (`test/fixtures/defaultUploadFields.json`).
  Region's are "Región" / "Region", the same as the report's
  (`locales/*/reportGeneration.json` `attributes.region`). Association's English label is
  "Cooperative", while the report's cover prints "Association" (`locales/en/reportGeneration.json`
  `words.association`). Printing the API label as is would change today's English cover.

## Goals / Non-Goals

**Goals:**

- The sheet and the cover follow the country's fields: what is in the report, in which order, and
  with which label.
- Custom values print by type, with the report's own formats.
- With the default configuration, or with no fields, every PDF is identical to today's.
  `reportAcceptance.test.tsx` stays unchanged and green.

**Non-Goals:** see the proposal. Exports (CAMPOS-8), the app's farm detail (CAMPOS-6), custom fields
on the cover, association on the sheet, and reordering core cells.

## Decisions

### D1 — The fields ride the selection to the worker

- `Selection` gains `uploadFields: UploadField[] | null`, taken from `DataContext.uploadFields`.
- It joins the selection `key`, so a pre-rendered complete PDF is not reused for other fields.
  This follows the rule "The complete report is ready before the download click".
- It does not join `imagesKey`: the images don't depend on the fields.
- `ReportPdfRequest` and the `start` `ZipCommand` gain `uploadFields: UploadField[] | null`. The
  worker passes them to `ReportDocument` in both paths, so a ZIP PDF equals the complete report
  for its farm.
- `ReportDocument`, `CoverPage` and `FarmSheetPage` gain an optional
  `uploadFields?: UploadField[] | null`.
- A `null` selection is not created because the fields are missing. The report stays available,
  and with `null` it prints today's report.
- *Rejected:* waiting for the fields before offering the report. A failed `GET /fields` would block
  the report for good. By the time a report exists, the farms were uploaded with the fields loaded
  (CAMPOS-4), so `null` is rare.

### D2 — One pure module decides what the report prints

`apps/web/src/utils/report/farmFields.ts` (no React):

```ts
export interface ReportFieldPlan {
  region: { inReport: boolean; label: string | null };      // label null → the report's own name
  association: { inReport: boolean; label: string | null };
  documents: { inReport: boolean };
  custom: CustomUploadField[];                              // in report, in the configuration's order
}
export const reportFieldPlan = (fields: UploadField[] | null | undefined, language: string): ReportFieldPlan;
export type CustomFieldValue =
  | { kind: "text"; text: string }
  | { kind: "link"; url: string };
export const customFieldValues = (farm: FarmData, plan: ReportFieldPlan, language: string):
  { field: CustomUploadField; label: string; value: CustomFieldValue }[];
```

- `null` or `undefined` fields give region, association and documents in the report, both labels
  `null`, and no custom field.
- With fields, a builtin is in the report when `enabled && inReport`. A builtin missing from the
  list counts as in the report, as the API would never omit one.
- The custom list is `fields.filter((field) => field.kind === "custom" && field.enabled && field.inReport)`
  in list order.
- `customFieldValues` keeps a field only when the farm has a value for it
  (`.filter(({ value }) => isPresent(value))`, where `isPresent` rejects `undefined`, `null` and
  a blank string). Its label is `localizedText(field.label, language)`.
- Formatting by type:
  - `number`: `formatDeclaredNumber(value, language)` when `typeof value === "number"`; otherwise
    `String(value)`;
  - `date`: `formatReportDate(String(value), language)`, which prints an unreadable date as written
    (`utils/dates.ts:16-23`);
  - `link`: `{ kind: "link", url: String(value) }`;
  - `text`: `String(value)`.
- *Why a pure module:* the rules can be tested without rendering a PDF, and `sections.tsx`
  (1014 lines) only places the cells.

### D3 — A builtin's label: the country's own, or the report's name of today

- The API sends a label for every field, the stored one or the default one, so the web can't
  tell an own label apart.
- The default labels are the template's row-2 headers. A web test already checks that each one
  maps back to its own column through `getHeaderKey` (`utils/excel.ts:607-613`; upload-fields
  spec, "Default configuration matches the web's template constants").
- So `ownLabel(field, column, language)` returns `localizedText(field.label, language)`, unless
  `getHeaderKey(label) === column`. That case returns `null`, and the report prints its own name.
  - Region uses column `region`, association uses `association`.
  - Documents can't have a label (upload-fields spec) and always print "Documentación".
- *Rejected:* printing the API label as is. The English cover would read "COOPERATIVE" instead
  of "ASSOCIATION" with the default configuration.
- *Rejected:* a `labelCustomized` flag in `GET /fields`. It is a contract change in CAMPOS-1's
  module for a case the header match already covers.
- *Coupling with CAMPOS-4:* CAMPOS-4 rewrites header matching in parallel. `ownLabel` uses only
  `getHeaderKey`'s exported contract (header in, key out) and compares it with `"region"` /
  `"association"`. Those are both the template column and the field id, so the check holds
  whichever of the two the rewritten function returns. If CAMPOS-4 merges first and renames or
  replaces the function, `ownLabel` calls its replacement, and the identity test in group 2
  catches a mismatch.
- *Known limit:* a country label that equals another template header is printed as that label.
  A country label that equals its own header (`Región` for region) prints the report's name,
  which is the same word.

### D4 — Where each item goes

- **Core grid:** unchanged, in today's order and with today's labels and values (D14).
- **Place cell:**
  - region in the report: label `País / <region label>`, where the region label is
    `plan.region.label ?? t("reportGeneration:attributes:region")`. The value is today's `place`
    (`sections.tsx:431-436`): country and region, or only the country when the farm has none.
  - region not in the report: label `t("reportGeneration:attributes:country")` and value the
    country name, or `N/D`.
  - The country alert note stays in either case.
- **Custom fields:**
  - one `DataItem` each, appended to the same `dataGrid` after "Superficie total", in the plan's
    order;
  - a link value prints its `referenceLines(url)` (`utils/report/wordBreaks.ts:49-54`), each line a
    `Link` to the URL when `showLinks`, otherwise a `Text`. The URL then prints exactly and never
    gets a hyphen;
  - `DataItem`'s `value: string` becomes `value: ReactNode`.
- **Documentation card:** rendered only when `plan.documents.inReport`. Its content is unchanged,
  "No disponible" included.
- **Cover:** the association entry is built only when `plan.association.inReport`. Its label is
  `plan.association.label ?? t("reportGeneration:words:association")`, and the cover upper-cases
  it as today. The existing `.filter(([, value]) => !!value)` still drops it when no farm has one.

### D5 — The formatter stays in `utils/report/`

The report has its own formats: "d MMM yyyy" dates through `formatReportDate`, and react-pdf
`Link` and `Text` with `referenceLines`. CAMPOS-6 (the app's farm detail) formats for MUI. Only
the type switch would be shared. The orchestrator is told, in case CAMPOS-6 wants to share the
pure part (`isPresent` and the number and date formatting).

### Data shape / API contract

N/A: no API, model or `schema.d.ts` change. The worker messages gain a structured-cloneable field
(plain JSON).

### Signal tracing

N/A: the change introduces no marker, verdict or state that another stage acts on.

## Risks / Trade-offs

- [The en association label changes the default cover] → D3. A test renders the default
  fixture in English with an association and checks that the cover reads "ASSOCIATION".
- [A stale pre-rendered PDF] → D1 puts the fields in `key`. A test changes the fields and expects
  a new render.
- [The ZIP and the complete report differ] → D1 carries the fields in `start`. The worker test
  checks the ZIP path.
- [A long custom value overflows a third-width cell] → text goes through react-pdf's hyphenation
  callback (`reportWordParts`, words over 30 characters split). Links go through
  `referenceLines`.
- [`reportAcceptance.test.tsx` needs changes] → the prop is optional and `undefined` means
  today's report. The file is not touched.

## Hazards (Step 2b)

| File | Failure mode | Evidence |
|---|---|---|
| `utils/report/sections.tsx` | A changed cell, label or order breaks the EUDR acceptance text. A long value runs past the page. | `reportAcceptance.test.tsx:88-107` renders `ReportDocument`; `wordBreaks.ts:1-12`; #231 redesigned these pages |
| `utils/report.tsx` | A required prop breaks `reportAcceptance.test.tsx`, which must stay unchanged | `reportAcceptance.test.tsx:91` calls `ReportDocument` without fields |
| `workers/reportPdf.worker.tsx` | A ZIP job keeps its shared data in `start`, so a field passed only to `render` makes ZIP PDFs differ | `reportPdf.worker.tsx:140-211`; #219 and #224 added fields the same way |
| `workers/reportPdfProtocol.ts` | A message field must be structured-cloneable | `reportPdfProtocol.ts:12-14` |
| `context/ReportContext.tsx` | A value missing from the selection `key` leaves a stale pre-rendered PDF | `ReportContext.tsx:251-261`; report-generation, "The complete report is ready before the download click" |
| `utils/report/farmFields.ts` (new) | Depends on `getHeaderKey`, which CAMPOS-4 may rewrite | `utils/excel.ts:607-613`; the parity test keeps the defaults mapping back |
| tests | None known |  |

## Open Questions

None. @BlancaMunizaga confirmed these answers at Puerta 1, on 2026-12-09:

1. Association stays on the cover only.
2. A builtin's label follows D3.
3. Custom fields go after the core cells.
4. With no fields, the report is today's.

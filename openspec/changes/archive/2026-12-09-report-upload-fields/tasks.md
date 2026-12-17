## Notes for the coder

- Web only. Do not touch `apps/web/src/utils/reportAcceptance.test.tsx`,
  `src/test/fixtures/regressionResults.json`, the API, `schema.d.ts` or any locale file.
- The prescribed identifiers (`reportFieldPlan`, `customFieldValues`, `isPresent`, `ownLabel`) and
  code idioms below are what the mutants' `--find` strings target. Keep them literal. If the final
  code must differ, adapt the `--find` string to the equivalent line and keep the same semantic
  mutation. Say so in your report.
- Mutants run with
  `node "${INVENTURES_PIPELINE_HOME:-$HOME/.inventures-pipeline}/current/runtime/falsify.mjs" --file <f> --find <s> --replace <s> --test <t> --expect red`
  from `apps/web`.
- Groups 1, 2, 3 and 4 write disjoint files. That is informative only: run them in order.

## 1. Pure field plan for the report

Files: apps/web/src/utils/report/farmFields.ts, apps/web/src/utils/report/farmFields.test.ts

- [x] 1.1 Create `utils/report/farmFields.ts` with `ReportFieldPlan`, `reportFieldPlan(fields, language)`, `CustomFieldValue`, `customFieldValues(farm, plan, language)`, `isPresent` and `ownLabel(field, column, language)` as design D2–D3 say.
  - The custom list is `fields.filter((field) => field.kind === "custom" && field.enabled && field.inReport)`.
  - The empty filter is `.filter(({ value }) => isPresent(value))`.
  - The number branch calls `formatDeclaredNumber(value, language)`, the date branch `formatReportDate(String(value), language)`.
  - The own-label test is `getHeaderKey(label) === column`.
- [x] 1.2 Tests in `utils/report/farmFields.test.ts`, with fields built from `src/test/fixtures/defaultUploadFields.json` plus custom fields:
  - `null` and `undefined` give every builtin in the report, `null` labels and no custom field;
  - the default fixture gives every builtin in the report and `null` labels in `es` and `en` (en association "Cooperative" → `null`);
  - a disabled builtin and one with `inReport: false` are out;
  - an own region label "Departamento"/"Department" is returned per language;
  - custom fields keep the configuration's order, and `inReport: false` or `enabled: false` drops one;
  - a missing key, `null` and `"  "` are dropped;
  - `number` `1234.5` → `"1.234,5"` (es) and `"1,234.5"` (en);
  - `date` `"2024-03-15"` → `"15 mar 2024"` / `"15 Mar 2024"`;
  - `link` → `{ kind: "link", url }`;
  - `text` as is.
- [x] 1.3 Mutants (fix tripwires: the module doesn't exist before this change). Each must turn 1.2 red:
  - `--file src/utils/report/farmFields.ts --find 'field.kind === "custom" && field.enabled && field.inReport' --replace 'field.kind === "custom" && field.enabled'`
  - `--find '.filter(({ value }) => isPresent(value))' --replace ''`
  - `--find 'formatDeclaredNumber(value, language)' --replace 'String(value)'`
  - `--find 'formatReportDate(String(value), language)' --replace 'String(value)'`
  - `--find 'getHeaderKey(label) === column' --replace 'false'`

## 2. Cover and farm sheet

Files: apps/web/src/utils/report/sections.tsx, apps/web/src/utils/report.tsx, apps/web/src/utils/reportFields.test.tsx

- [x] 2.1 `ReportDocument` gains an optional `uploadFields?: UploadField[] | null` and passes it to `CoverPage` and every `FarmSheetPage`. Each page computes `reportFieldPlan(uploadFields, language)`.
- [x] 2.2 `CoverPage`: build the association entry only when `plan.association.inReport`. Its label is `plan.association.label ?? t("reportGeneration:words:association")`. Keep the empty-value filter.
- [x] 2.3 `FarmSheetPage`, as design D4 says:
  - the place cell depends on `plan.region.inReport`, with the label `plan.region.label ?? t("reportGeneration:attributes:region")`;
  - the Documentation card is guarded by `plan.documents.inReport &&`;
  - one `DataItem` per entry of `customFieldValues(farm, plan, language)` after "Superficie total";
  - `DataItem.value` becomes a `ReactNode`;
  - a link value is `referenceLines(url)` lines, each a `Link` when `showLinks`, otherwise a `Text`.
- [x] 2.4 Tests in a new `src/utils/reportFields.test.tsx`, rendering `ReportDocument` with `pagesText` and `pdfTree`/`findAll` (`src/test/pdfTree.ts`), as `report.test.tsx` does:
  - **identity (regression guard):** without `uploadFields`, with `uploadFields: null` and with the default fixture, the pages' text is equal, in `es` and in `en`, for farms with an association, a region and documents. In `en` the cover reads "ASSOCIATION", never "COOPERATIVE";
  - a custom text field with a value shows label and value after "Superficie total" on its farm's sheet, and not on the sheet of a farm without it;
  - `inReport: false` hides it;
  - a number, a date and a link print as 1.2 says. The link is a `Link` node with `src` equal to the URL when `showLinks`, and plain text with `showLinks: false`;
  - region disabled: the place cell reads "País" and "Colombia", and no "País / Región";
  - own region label: "País / Departamento" (es) and "Country / Department" (en);
  - documents not in the report: no "DOCUMENTACIÓN"/"Documentación" and no "No disponible";
  - association disabled: the cover has no association although a farm has one;
  - a custom field never appears on the cover.
- [x] 2.5 Mutants. Each must turn 2.4 red:
  - fix tripwire: `--file src/utils/report/sections.tsx --find 'plan.documents.inReport &&' --replace 'true &&'`;
  - fix tripwire: on `src/utils/report/sections.tsx`, the cover's `plan.association.inReport` guard replaced by `true` (write the exact `--find` from the code);
  - fix tripwire: `--find 'customFieldValues(farm, plan, language)' --replace '[]'`;
  - regression guard: `--file src/utils/report/farmFields.ts --find 'getHeaderKey(label) === column' --replace 'false' --test src/utils/reportFields.test.tsx`. It shows the identity test catches the English cover reading "COOPERATIVE" with the default configuration.

## 3. Worker and protocol

Files: apps/web/src/workers/reportPdfProtocol.ts, apps/web/src/workers/reportPdf.worker.tsx, apps/web/src/workers/reportPdf.worker.test.tsx

- [x] 3.1 `ReportPdfRequest` and the `start` `ZipCommand` gain `uploadFields: UploadField[] | null`, with a doc comment. The worker keeps it in `ZipJob`, and `renderDocument` passes `uploadFields={params.uploadFields}` to `ReportDocument` in both paths.
- [x] 3.2 Tests in `reportPdf.worker.test.tsx`, following its categories tests (`:76`, `:104`):
  - a `render` request hands its `uploadFields` to the document;
  - a ZIP job's `start` fields reach every farm it adds.
- [x] 3.3 Mutant (fix tripwire): `--file src/workers/reportPdf.worker.tsx --find 'uploadFields={params.uploadFields}' --replace 'uploadFields={null}'` turns 3.2 red.

## 4. Report context

Files: apps/web/src/context/ReportContext.tsx, apps/web/src/context/ReportContext.test.tsx

- [x] 4.1 Add `uploadFields` (from `DataContext`) to `Selection`, its `useMemo` dependencies and the `key` array, not to `imagesKey`. Pass `uploadFields: s.uploadFields` in `render`, `renderFirstFarm` and `startZip`. A selection is not null because the fields are.
- [x] 4.2 Tests in `ReportContext.test.tsx`, following the edited-categories test (`:300-320`):
  - the complete render request, the large-report preview request and the ZIP `start` carry the selected country's fields;
  - with `uploadFields: null` the report is still offered;
  - changing the fields after the pre-render triggers a new render request with the new fields and no new image fetch.
- [x] 4.3 Mutants (fix tripwires). Each must turn 4.2 red:
  - `--file src/context/ReportContext.tsx --find 'uploadFields: s.uploadFields,' --replace 'uploadFields: null,'`. It hits the first site. Check the other two by hand if `falsify.mjs` only replaces once;
  - the `uploadFields` entry removed from the `key` array (write the exact `--find` from the code).

## 5. Checks

Files: apps/web/src/**

- [ ] 5.1 From `apps/web`:
  - `pnpm exec vitest run src/utils/report src/utils/reportFields.test.tsx src/utils/report.test.tsx src/utils/reportAcceptance.test.tsx src/workers src/context/ReportContext.test.tsx`;
  - `pnpm exec tsc --noEmit`;
  - `pnpm run lint`.

  `git diff --exit-code -- src/utils/reportAcceptance.test.tsx src/test/fixtures/regressionResults.json` must be empty.

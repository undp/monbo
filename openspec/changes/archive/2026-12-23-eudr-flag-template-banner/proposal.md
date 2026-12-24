## Why

After `eudr-flag-api` and `eudr-flag-web-types`, each country's fields say which data the EUDR due diligence needs, but nothing a user sees says it. The two places where that matters most are the template the user fills in and the moment the farms are loaded. This change, the third of the `eudr-flag-*` batch (variant A of the client demo), marks the EUDR columns in the generated template and warns, without blocking, in the upload step when loaded farms lack EUDR data.

## What Changes

- **Template (methods 1 and 3) and its Excel examples:** row 1 adds "EUDR" over every column of a field marked for the EUDR: "OBLIGATORIO · EUDR" / "MANDATORY · EUDR" when it is also required, "EUDR" alone when it is optional. The header (row 2) of those columns is Monbo's light leaf green (`leafLight`, `#5CC08A`) with bold `onLeafLight` (`#06301F`) text (6.5:1) instead of the light blue tint.
- **Default template fixtures are not regenerated.** They remain the record of the templates served before per-country fields and the reference of the exports' header rows. The parity test now pins rows 2–3 to them and row 1 to them plus the default EUDR marks.
- **Results Excel downloads are unchanged:** no EUDR mark, no green header.
- **Upload step warning:** above the list of loaded farms, a non-blocking warning counts the farms (of the sources that can be uploaded) that lack data of an enabled builtin or custom field marked for the EUDR, and how many lack each one: «3 parcelas sin datos necesarios para la EUDR: Fecha producción (1), Producción (2). Puedes continuar igual; complétalos si vas a declarar estas parcelas en la debida diligencia EUDR.» It shows on both pages that use the upload step (module 1's and the territorial analysis'). It is not in the PDF report.

## Capabilities

### New Capabilities

(none)

### Modified Capabilities

- `farm-upload`: the template's row 1 carries the EUDR mark and its default parity changes; the upload step warns about farms without EUDR data.
- `interface-style`: the template's EUDR headers have their own color; the downloads don't.

## Impact

- Web code: `apps/web/src/utils/uploadTemplate.ts`, `apps/web/src/utils/excelLook.ts`, `apps/web/src/utils/resultsExport.ts` (one literal), `apps/web/src/utils/uploadFields.ts`, new `apps/web/src/components/page/uploadData/EudrGapsBanner.tsx`, `apps/web/src/components/page/uploadData/FarmsUploadStep.tsx`, `apps/web/src/locales/{es,en}/common.json`.
- Web tests: `utils/uploadTemplate.test.ts`, `utils/uploadFields.test.ts`, `utils/resultsExport.test.ts` (unchanged guard), new `components/page/uploadData/EudrGapsBanner.test.tsx`, `components/page/uploadData/FarmsUploadStep.test.tsx`.
- Unchanged: the readers (row 1 is never read), the API, the report, the exports, usage events.

## Non-goals

- Blocking or requiring anything because of the EUDR mark.
- A warning in the PDF report, the results or the exports.
- The manual form, the geo help and the admin (`eudr-flag-form-help-marks`, `eudr-flag-admin-ui`).
- Regenerating the default template fixtures.

Groups 1–2 write disjoint files; group 3 writes test files only. Run web commands from `apps/web`. Mutants run from the repository root with `node "${INVENTURES_PIPELINE_HOME:-$HOME/.inventures-pipeline}/current/runtime/falsify.mjs" --file <file> --find <find> --replace <replace> --test <test>`. A **fix tripwire** must be seen red on the pre-change tree before the fix; a **regression guard** is falsified by its mutant on the post-change tree. Tests mock `@/api/*`, never `fetch` (CLAUDE.md).

## 1. The section

Files: apps/web/src/components/page/uploadData/ReportTypeSection.tsx, apps/web/src/components/page/uploadData/ReportTypeSelect.tsx, apps/web/src/components/page/uploadData/FarmsUploadStep.tsx

- [x] 1.1 Create `ReportTypeSection.tsx` per design D1, with a doc comment and the guard written verbatim `if (reports === null || reports.length <= 1) return null;`.
- [x] 1.2 `FarmsUploadStep.tsx` per D2: `<ReportTypeSection disabled={disabled} />` verbatim before the methods `FlowSection` of the `page` variant; remove `ReportTypeSelect` from `picker`; render it first in the `embedded` column. `ReportTypeSelect.tsx`: drop `sx={{ marginBottom: 2 }}` and update its doc comment (it sits in its own section on the upload pages).

## 2. Texts

Files: apps/web/src/locales/es/common.json, apps/web/src/locales/en/common.json

- [x] 2.1 Add `farmsUpload.reportType.title` and `farmsUpload.reportType.subtitle` in both locales per D3.

## 3. Tests

Files: apps/web/src/components/page/uploadData/ReportTypeSection.test.tsx, apps/web/src/components/page/uploadData/FarmsUploadStep.test.tsx

- [x] 3.1 `ReportTypeSection.test.tsx` (new), **fix tripwires**: nothing is rendered (no section, no combobox) with one report and with `null`; with EUDR and `organico`, a section named «¿Qué tipo de informe quieres generar?» shows the subtitle and holds the «Tipo de informe» combobox; with `disabled`, the combobox is disabled; in English, the section is titled "Which type of report do you want to create?". Mutant: `--file apps/web/src/components/page/uploadData/ReportTypeSection.tsx --find 'reports.length <= 1' --replace 'reports.length < 1' --test apps/web/src/components/page/uploadData/ReportTypeSection.test.tsx`.
- [x] 3.2 `FarmsUploadStep.test.tsx`, **fix tripwire**: with a `DataContext` holding EUDR and `organico`, the page variant's sections come in the order «¿Qué tipo de informe quieres generar?», «¿Cómo tienes tus polígonos o puntos?», and the methods section has no «Tipo de informe» combobox. **Regression guard**: with one report, no report section is rendered and the methods section is first. Mutant: `--file apps/web/src/components/page/uploadData/FarmsUploadStep.tsx --find '<ReportTypeSection disabled={disabled} />' --replace '' --test apps/web/src/components/page/uploadData/FarmsUploadStep.test.tsx`. `ReportTypeSelect.test.tsx` stays as is (regression guards of the select).
- [ ] 3.3 Done when, from `apps/web`, `pnpm exec tsc --noEmit`, `pnpm run lint`, `pnpm test` (including `locales.test.ts` and `typeScale.test.ts`) and `pnpm run build` pass, and both mutants were run and reported FALSIFIED.

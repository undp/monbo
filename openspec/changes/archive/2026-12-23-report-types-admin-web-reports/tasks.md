Groups 1–3 write disjoint files. Group 4 writes test files only. Run web commands from `apps/web`. Mutants run with `node "${INVENTURES_PIPELINE_HOME:-$HOME/.inventures-pipeline}/current/runtime/falsify.mjs" --file <file> --find <find> --replace <replace> --test <test>`. Tests mock `@/api/*`, never `fetch`.

## 1. Navigation

Files: apps/web/src/components/reusable/Header/adminSections.ts, apps/web/src/locales/es/common.json, apps/web/src/locales/en/common.json

- [x] 1.1 Replace the fields entry with the reports entry (design D3), and swap `header.admin.fields` for `header.admin.reports` in both locales.

## 2. Page

Files: apps/web/src/app/[locale]/admin/(signed-in)/reports/page.tsx, apps/web/src/components/page/admin/AdminReportsPageContent.tsx, apps/web/src/components/page/admin/ReportCard.tsx, apps/web/src/components/page/admin/ReportFormDialog.tsx

- [x] 2.1 Create the route and `AdminReportsPageContent` (D1), with the load, the locks for an unreadable or invalid file, the cap, the selector note and the delete modal.
- [x] 2.2 Create `ReportCard` (D2), writing the trash's condition exactly as given.
- [x] 2.3 Create `ReportFormDialog` (D1), sending only changed texts on edit.

## 3. Texts

Files: apps/web/src/locales/es/admin.json, apps/web/src/locales/en/admin.json

- [x] 3.1 Add `admin.reports` per D4 and the spec's sentences.

## 4. Tests

Files: apps/web/src/components/page/admin/AdminReportsPageContent.test.tsx, apps/web/src/components/page/admin/ReportFormDialog.test.tsx, apps/web/src/components/page/admin/AdminShell.test.tsx, apps/web/src/components/reusable/Header/MainNavigation.test.tsx

- [x] 4.1 `AdminShell.test.tsx` (`:54`) and `MainNavigation.test.tsx` (`:255`, `:361`): expect «Informes» / "Reports" at `/admin/reports` instead of «Campos». They stay **regression guards** of the navigation (**fix tripwire** for "Sidebar": mutant `--file src/components/reusable/Header/adminSections.ts --find '"/admin/reports"' --replace '"/admin/fields"' --test src/components/page/admin/AdminShell.test.tsx`).
- [x] 4.2 `AdminReportsPageContent.test.tsx` (new), **fix tripwires**: "The built-in report only" (chips, locked switch with its reason as accessible description, no trash, «Editar campos» href), "Publish it", "Cap reached", "Delete a report", an unreadable file locks every write, and a 404 on a write reloads the list. Mutant: `--file src/components/page/admin/ReportCard.tsx --find '!report.builtin' --replace 'true' --test src/components/page/admin/AdminReportsPageContent.test.tsx`.
- [x] 4.3 `ReportFormDialog.test.tsx` (new), **fix tripwires**: "Create a report" (the body and the navigation to the editor), "A name in use" (the refusal under the name, the dialog stays open), and an edit that changes only the English name sends only `name`. Mutant: `--file src/components/page/admin/ReportFormDialog.tsx --find 'report_name_used' --replace 'unknown_code' --test src/components/page/admin/ReportFormDialog.test.tsx` (write the code's comparison with the literal `report_name_used` once in the file).
- [x] 4.4 Done when `pnpm exec tsc --noEmit`, `pnpm run lint`, `pnpm test` and `pnpm run build` pass.

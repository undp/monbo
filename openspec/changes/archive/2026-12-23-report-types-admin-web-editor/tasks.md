Groups 1–4 write disjoint files. Group 5 writes test files only. Run web commands from `apps/web`. Mutants run with `node "${INVENTURES_PIPELINE_HOME:-$HOME/.inventures-pipeline}/current/runtime/falsify.mjs" --file <file> --find <find> --replace <replace> --test <test>`. Tests mock `@/api/*`, never `fetch`.

## 1. API clients and types

Files: apps/web/src/api/adminFields.ts, apps/web/src/api/adminReports.ts, apps/web/src/interfaces/UploadReport.ts

- [x] 1.1 Give every function of `adminFields.ts` the `reportId` parameter and the new paths (design D1); update the file's comments.
- [x] 1.2 Create `adminReports.ts` with `listAdminReports`, `createAdminReport`, `updateAdminReport`, `setAdminReportEnabled` and `deleteAdminReport`, each with a doc comment of its refusals, over the shared `request` helper.
- [x] 1.3 Re-export the admin report types in `interfaces/UploadReport.ts`.

## 2. Locks

Files: apps/web/src/components/page/admin/fieldRules.ts

- [x] 2.1 Add `builtinReport` and the EUDR lock per D2, writing the check exactly as given.

## 3. Editor

Files: apps/web/src/components/page/admin/AdminFieldsPageContent.tsx, apps/web/src/components/page/admin/FieldFormDialog.tsx, apps/web/src/app/[locale]/admin/(signed-in)/reports/[id]/page.tsx, apps/web/src/app/[locale]/admin/(signed-in)/fields/page.tsx

- [x] 3.1 `AdminFieldsPageContent`: take `reportId`, load both lists, title, way back and not-found state (D1); pass `builtinReport` to `fieldLocks` and `reportId` to every call and to `FieldFormDialog`.
- [x] 3.2 Add the "also removed from" sentence to the delete modal (D3).
- [x] 3.3 `FieldFormDialog`: take `reportId` and pass it (D1).
- [x] 3.4 Create the route `reports/[id]/page.tsx` (D1) and delete `fields/page.tsx`.

## 4. Texts

Files: apps/web/src/locales/es/admin.json, apps/web/src/locales/en/admin.json

- [x] 4.1 Apply D4 in both locales.

## 5. Tests

Files: apps/web/src/components/page/admin/fieldRules.test.ts, apps/web/src/components/page/admin/AdminFieldsPageContent.test.tsx, apps/web/src/components/page/admin/FieldFormDialog.test.tsx

- [x] 5.1 `fieldRules.test.ts`, **fix tripwires** for "The EUDR minimum is locked" and "The same field in another report": with `builtinReport` true, `productionDate`, `production` and `cropType` get the EUDR lock on the three switches and `productionDateEnd` doesn't; with false, none of them does. Mutant: `--file src/components/page/admin/fieldRules.ts --find 'if (builtinReport && EUDR_MINIMUM_IDS.includes(field.id))' --replace 'if (false)' --test src/components/page/admin/fieldRules.test.ts`. The existing lock tests (core, enable first, the date pair, file) stay **regression guards** with `builtinReport` false.
- [x] 5.2 `AdminFieldsPageContent.test.tsx`: render with `reportId`, mock `listAdminReports` too, and expect the calls with the report id (the existing create, switch, move, delete, invalid file and cap tests stay **regression guards** with the new texts). New **fix tripwires**:
  - the title is the report's name and the way back links to `/es/admin/reports`;
  - "Deleting a field used by other reports": the modal says «También se quita de: Orgánico.»;
  - "Unknown report": a `reportId` absent from `listAdminReports` shows «Este informe no existe en tu país.» and no list;
  - "Taking the crop type out of another report": in `organico`'s editor, turning off `cropType`'s include switch calls `setAdminFieldEnabled` with `organico`, `cropType`, `false`.

  Mutant: `--file src/components/page/admin/AdminFieldsPageContent.tsx --find 'r.id !== reportId &&' --replace '' --test src/components/page/admin/AdminFieldsPageContent.test.tsx` (write D3's filter with that exact text; the modal then names the current report too).
- [x] 5.3 `FieldFormDialog.test.tsx`: pass `reportId` and expect it in `createAdminField` and `updateAdminField` (**regression guards** of the form's own rules).
- [ ] 5.4 Done when `pnpm exec tsc --noEmit`, `pnpm run lint`, `pnpm test` and `pnpm run build` pass.

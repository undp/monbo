Groups 1–4 write disjoint files; group 5 writes test files only. Run web commands from `apps/web`. Mutants run from the repository root with `node "${INVENTURES_PIPELINE_HOME:-$HOME/.inventures-pipeline}/current/runtime/falsify.mjs" --file <file> --find <find> --replace <replace> --test <test>`; each `--find` must match one site, which is why the design gives some lines verbatim. A **fix tripwire** must be seen red on the pre-change tree (this change's parent, after `report-own-fields-api`) before the fix; a **regression guard** is falsified by its mutant on the post-change tree. Tests mock `@/api/*`, never `fetch` (CLAUDE.md).

## 1. Client and test factory

Files: apps/web/src/api/adminFields.ts, apps/web/src/test/factories.ts

- [x] 1.1 `api/adminFields.ts`: add `addAdminBuiltinField` per design D5 and rewrite the comments of `createAdminField`, `setAdminFieldEnabled`, `reorderAdminFields` and `deleteAdminField` to per-report behaviour (no catalogue, no "every report").
- [x] 1.2 `test/factories.ts`: `makeAdminUploadFields` gets `availableBuiltins: []`; `makeAdminReports`' `organico` gets its own custom field (`makeCustomField({ id: "cert_org", label: { es: "Certificado orgánico", en: "Organic certificate" } })`) and its doc comment no longer says it shares fields.

## 2. Rules and the menu

Files: apps/web/src/components/page/admin/fieldRules.ts, apps/web/src/components/page/admin/AddFieldMenu.tsx

- [x] 2.1 `fieldRules.ts`: export `canDelete` (D2, verbatim) and `endDateAddLock` (D3, with its two verbatim lines and `END_NEEDS_START_LOCK = "admin:fields:add:endNeedsStart"`). `fieldLocks` keeps its keys.
- [x] 2.2 New `AddFieldMenu.tsx` per D1, with a doc comment, the verbatim `pick` helper, `pick(() => onAddBuiltin(field.id))` and `disabled={capReached}`, labels in the admin's language (`adminLanguage`, `localizedText`), sizes from `FONT_SIZE` and no `outline`.

## 3. The page

Files: apps/web/src/components/page/admin/FieldRow.tsx, apps/web/src/components/page/admin/AdminFieldsPageContent.tsx

- [x] 3.1 `FieldRow.tsx`: remove the red chip block and its now-unused icon import; add the `deletable` prop and render the trash with `{deletable && (` verbatim; update the component's doc comment ("One upload field of the report").
- [x] 3.2 `AdminFieldsPageContent.tsx` per D2 and D4: `<AddFieldMenu>` as the header action (`available={data?.availableBuiltins ?? []}`), `addBuiltin` through `run` with `"admin:fields:addError"`, the reload clause written verbatim `if (errorKey === "admin:fields:addError" && e instanceof AdminApiError && (e.status === 400 || e.status === 404)) {`, `deletable={canDelete(field, !!report?.builtin)}` on each row, the modal and done message per kind with `const removing = toDelete?.kind === "builtin";` verbatim, and no `alsoIn`. Update the component's doc comment.

## 4. Texts

Files: apps/web/src/locales/es/admin.json, apps/web/src/locales/en/admin.json

- [x] 4.1 Apply design D6's table to both locales, add the new keys and remove `fields.new`, `fields.row.disabled` and `fields.delete.alsoIn` from both.

## 5. Tests

Files: apps/web/src/components/page/admin/fieldRules.test.ts, apps/web/src/components/page/admin/AddFieldMenu.test.tsx, apps/web/src/components/page/admin/AdminFieldsPageContent.test.tsx, apps/web/src/components/page/admin/AdminReportsPageContent.test.tsx

- [x] 5.1 `fieldRules.test.ts`, **fix tripwires**: `canDelete` is true for a custom field and for `region` in any report, true for `cropType` in `organico`, false for `cropType`, `production` and `productionDate` in the built-in report and false for every core field; `endDateAddLock` returns `admin:fields:add:endNeedsStart` when `productionDate` is missing or inactive and `null` when it is active. Mutants: `--file apps/web/src/components/page/admin/fieldRules.ts --find '&& !eudrMinimum' --replace '' --test apps/web/src/components/page/admin/fieldRules.test.ts`, and `--file apps/web/src/components/page/admin/fieldRules.ts --find 'return startActive ? null : END_NEEDS_START_LOCK;' --replace 'return null;' --test apps/web/src/components/page/admin/fieldRules.test.ts`.
- [x] 5.2 `AddFieldMenu.test.tsx` (new), **fix tripwires**: the button opens a menu with «Campos sugeridos», one item per available field by label, and «Crear campo nuevo»; choosing «Región» calls `onAddBuiltin("region")` and closes the menu; «Fecha fin producción» is disabled with «Agrega y activa primero la fecha de producción.» when `productionDate` isn't active; with no available field it says «Este informe ya tiene todos los campos sugeridos.»; at the cap «Crear campo nuevo» is disabled and shows the cap sentence, and otherwise calls `onCreate`; English labels in English. Mutants (both `--file apps/web/src/components/page/admin/AddFieldMenu.tsx --test apps/web/src/components/page/admin/AddFieldMenu.test.tsx`): `--find 'pick(() => onAddBuiltin(field.id))' --replace 'pick(() => undefined)'`, and `--find 'disabled={capReached}' --replace 'disabled={false}'`.
- [x] 5.3 `AdminFieldsPageContent.test.tsx`, rewritten for "Fields administration UI" (English):
  - **fix tripwires** — an inactive field has the switch «Active», no «Not in this report» chip, and its required and PDF switches say «Activate the field to change this.»; the built-in report gives a trash to the custom rows, `productionDateEnd`, `region` and `association` and none to the core rows or the EUDR minimum; choosing «Add field» › «Region» calls `addAdminBuiltinField("token", "organico", "region")` and renders the returned list with the message; an add refused with 400 reloads the list; the trash of `region` opens «Remove Region from this report?», and confirming calls `deleteAdminField` and shows «You removed Region from this report.»; the custom modal says «It is deleted from this report» and names no other report;
  - **regression guards** — the remaining existing tests (order, core text, locks, refusals, the pencil reasons, the 404 reload);
  - delete the `alsoIn` tests (the behaviour is gone).

  Mutants: `--file apps/web/src/components/page/admin/FieldRow.tsx --find '{deletable && (' --replace '{field.kind === "custom" && ('`; `--file apps/web/src/components/page/admin/AdminFieldsPageContent.tsx --find 'const removing = toDelete?.kind === "builtin";' --replace 'const removing = false;'`; `--file apps/web/src/components/page/admin/AdminFieldsPageContent.tsx --find '(e.status === 400 || e.status === 404)' --replace 'e.status === 409'`; `--file apps/web/src/locales/en/admin.json --find '"enabled": "Active",' --replace '"enabled": "In this report",'`. Each with `--test apps/web/src/components/page/admin/AdminFieldsPageContent.test.tsx`.
- [x] 5.4 `AdminReportsPageContent.test.tsx` (Spanish), **fix tripwires**: with `catalogueErrors`, the page says «El archivo de campos de tu país tiene errores, así que el informe EUDR usa la configuración por defecto hasta que se corrija:»; the delete modal of `organico` says «Sus campos se eliminan con él.». Mutant: `--file apps/web/src/locales/es/admin.json --find 'Sus campos se eliminan con él.' --replace 'Sus campos personalizados se quedan en tu país para los otros informes.' --test apps/web/src/components/page/admin/AdminReportsPageContent.test.tsx`.
- [ ] 5.5 Done when, from `apps/web`, the `schema.d.ts` check, `pnpm exec tsc --noEmit`, `pnpm run lint`, `pnpm test` (including `locales.test.ts`, `typeScale.test.ts` and `focusRing.test.tsx`) and `pnpm run build` pass, and every mutant above was run and reported FALSIFIED.

Group 1 and group 2 write disjoint files. Run web commands from `apps/web`. Mutants run with `node "${INVENTURES_PIPELINE_HOME:-$HOME/.inventures-pipeline}/current/runtime/falsify.mjs" --file <file> --find <find> --replace <replace> --test <test>`.

## 1. Locks, reload and copy

Files: apps/web/src/components/page/admin/fieldRules.ts, apps/web/src/components/page/admin/AdminFieldsPageContent.tsx, apps/web/src/locales/es/admin.json, apps/web/src/locales/en/admin.json

- [x] 1.1 In `fieldRules.ts`:
  - give `fieldLocks` the signature `(field, editable, fields: readonly UploadField[])` (design D1);
  - add `FIXED_NAME_LOCK` for the pencil of `productionDate`, `productionDateEnd`, `production` and `cropType`;
  - add `START_DATE_FIRST_LOCK` for `enabled` of `productionDateEnd` when `productionDate` is disabled. Write the check exactly as `const startDateOff = fields.some((f) => f.id === "productionDate" && !f.enabled);`;
  - remove `DOCUMENTS_LOCK`;
  - make `editableParts` offer a label only when `field.kind === "builtin" && (field.id === "region" || field.id === "association")`.
- [x] 1.2 In `AdminFieldsPageContent.tsx`, pass `data.fields` to `fieldLocks`. In `toggleEnabled`, call `await load()` instead of `replace(updated)` when `field.id === "productionDate"` (design D2). Write it exactly as `if (field.id === "productionDate") await load(); else replace(updated);`.
- [x] 1.3 In both `admin.json` locales:
  - add `fields.locks.fixedName` and `fields.locks.startDateFirst`;
  - remove `fields.locks.documents`;
  - replace `fields.locks.core`, `fields.legend.core` and `fields.legend.builtin` with the copy in the proposal.
  - Done when `src/locales/locales.test.ts` passes.

## 2. Tests

Files: apps/web/src/components/page/admin/fieldRules.test.ts, apps/web/src/components/page/admin/AdminFieldsPageContent.test.tsx

- [x] 2.1 `fieldRules.test.ts`: pass the default fields to every `fieldLocks` call.
  - Replace "doesn't offer to edit documents" with **fix tripwire** "locks the name of the production fields", red before: each of the four has `edit` `admin:fields:locks:fixedName` and free switches.
  - Add **fix tripwire** "locks the end date's enable switch while the start date is off", red before. Mutant: `--file src/components/page/admin/fieldRules.ts --find 'f.id === "productionDate" && !f.enabled' --replace 'f.id === "__none__" && !f.enabled'`.
  - Make `editableParts`' "offers nothing" test cover `cropType`, `documents` and `producer`.
- [x] 2.2 `AdminFieldsPageContent.test.tsx`, one test per scenario of the delta spec:
  - update the legend expectations and the kind chips (`documents` «Fixed», the four production fields «Suggested»);
  - update the core pencil's description to the new copy;
  - replace the Documents pencil test with "The production fields can't be renamed";
  - add "The end date waits for the start date";
  - add "Turning the crop type off" (`setAdminFieldEnabled` receives `cropType`, `false`). Mock `@/api/adminFields`, never `fetch`.
- [x] 2.3 Same file: **fix tripwire** "turning the production date off reloads the list". After the switch, `listAdminFields` is called a second time and the end date's row shows «Not active» from the mocked reload. Red before. Mutant: `--file src/components/page/admin/AdminFieldsPageContent.tsx --find 'if (field.id === "productionDate") await load(); else replace(updated);' --replace 'replace(updated);'`. Done when these two test files and `src/locales/locales.test.ts` pass with `pnpm exec vitest run <path>`. The whole web type-check goes green only once the batch's last change lands.

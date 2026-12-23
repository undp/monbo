Group 1 writes code and locales, group 2 test files only; they are disjoint. Run web commands from `apps/web`. Mutants run with `node "${INVENTURES_PIPELINE_HOME:-$HOME/.inventures-pipeline}/current/runtime/falsify.mjs" --file <file> --find <find> --replace <replace> --test <test>` (paths relative to `apps/web`). Needs `eudr-flag-api` applied.

## 1. Switch, text and legend

Files: apps/web/src/components/page/admin/fieldRules.ts, apps/web/src/components/page/admin/FieldRow.tsx, apps/web/src/components/page/admin/AdminFieldsPageContent.tsx, apps/web/src/locales/es/admin.json, apps/web/src/locales/en/admin.json

- [x] 1.1 In `fieldRules.ts`, add `eudr: string | null` to `FieldLocks` and set it as design D1 (`FILE_LOCK`, `CORE_LOCK`, and exactly `eudr: enableFirst,`).
- [x] 1.2 In `FieldRow.tsx`, add `onToggleEudr` to `Props`, the fourth `FieldSwitch` after the report one, and `field.eudr ? t("admin:fields:row:eudr") : null` as the last item of the core text (design D2, D3).
- [x] 1.3 In `AdminFieldsPageContent.tsx`, widen `toggleFlag`'s `flag` to `"required" | "inReport" | "eudr"`, pass, written exactly, `onToggleEudr={(value) => toggleFlag(field, "eudr", value)}`, and add the legend line after the list of kinds.
- [x] 1.4 Add `fields.row.eudr`, `fields.row.eudrLabel` and `fields.legend.eudr` to both `admin.json` with the copy of the design. Done when `src/locales/locales.test.ts` passes.

## 2. Tests

Files: apps/web/src/components/page/admin/fieldRules.test.ts, apps/web/src/components/page/admin/AdminFieldsPageContent.test.tsx

- [x] 2.1 `fieldRules.test.ts`: include `eudr` in every expected `FieldLocks`; **fix tripwire** (new behaviour, red before) "locks the EUDR switch of a disabled field": a disabled `region` has `eudr: "admin:fields:locks:enableFirst"`, an enabled one `null`, a core field `CORE_LOCK`, an unwritable file `FILE_LOCK`. Mutant: `--file src/components/page/admin/fieldRules.ts --find 'eudr: enableFirst,' --replace 'eudr: null,' --test src/components/page/admin/fieldRules.test.ts`.
- [x] 2.2 `AdminFieldsPageContent.test.tsx` (mock `@/api/adminFields`, never `fetch`), one test per scenario of the delta spec:
  - **fix tripwire** "Marking a field": turning on the switch named «Marcar el campo Región como necesario para la EUDR» calls `updateAdminField` with `(token, "region", { eudr: true })` exactly, and the row shows the switch on from the mocked response. Mutant: `--file src/components/page/admin/AdminFieldsPageContent.tsx --find 'toggleFlag(field, "eudr", value)' --replace 'toggleFlag(field, "inReport", value)' --test src/components/page/admin/AdminFieldsPageContent.test.tsx`;
  - "A disabled field": the switch of a disabled `cropType` is disabled and described by «Activa el campo para cambiar esto.»;
  - "The fixed fields": the producer's row text is «Siempre activo · Obligatorio · En el reporte · EUDR», the ID's «Siempre activo · Opcional · En el reporte»;
  - "The legend": the EUDR line is shown.
- [ ] 2.3 Done when `pnpm exec tsc --noEmit`, `pnpm run lint` and `pnpm test` pass.

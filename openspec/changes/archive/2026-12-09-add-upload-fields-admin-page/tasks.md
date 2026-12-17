Depends on `add-upload-fields-admin-api` (generated types). Groups 1 to 4 write disjoint
files; group 5 writes the tests.

The tripwires are **regression guards** for new behaviour: green on the post-change tree,
red under their named mutant (run with
`node "${INVENTURES_PIPELINE_HOME:-$HOME/.inventures-pipeline}/current/runtime/falsify.mjs"`).
Adjust a `--find` literal to the actual line if formatting differs, keeping the same
minimal edit.

## 1. API client and types

Files: apps/web/src/api/adminFields.ts, apps/web/src/interfaces/UploadField.ts

- [x] 1.1 Re-export `AdminUploadFields`, `FieldCreate`, `FieldUpdate` and
  `FieldsOrderInput` in `interfaces/UploadField.ts`.
- [x] 1.2 `api/adminFields.ts`: the five calls of design D-a over `request`, with a short
  doc comment on the 400/409 cases (like `adminCategories.ts`).

## 2. Rules

Files: apps/web/src/components/page/admin/fieldRules.ts

- [x] 2.1 `fieldLocks(field, editable)` → for `enabled`, `required`, `inReport`, `edit`,
  `move`: off-limits or not and the i18n key of the reason (design D-d).
- [x] 2.2 `editableParts(field)` → `{ label, example, type }` per kind (custom: label,
  example, type shown read-only; region/association: label; documents/core: none).
- [x] 2.3 `moveField(ids, index, delta)` → the new order, unchanged at the ends.

## 3. Page, row and dialog

Files: apps/web/src/components/page/admin/AdminFieldsPageContent.tsx, apps/web/src/components/page/admin/FieldRow.tsx, apps/web/src/components/page/admin/FieldFormDialog.tsx, apps/web/src/app/[locale]/admin/(signed-in)/fields/page.tsx

- [x] 3.1 `FieldRow`: label in the admin language, kind chip (core with a lock icon,
  built-in, new + type + key), up/down `IconButton`s with aria-labels, three switches,
  edit button, reasons as visible text (design D-d). Sizes through `FONT_SIZE`.
- [x] 3.2 `FieldFormDialog`: create (labels, type radio with a one-line explanation each,
  example) and edit (labels/example per `editableParts`, type and key read-only); says the
  key comes from the Spanish label and is permanent, as is the type; client validation of
  design D-f.
- [x] 3.3 `AdminFieldsPageContent`: load with `withToken(listAdminFields)`, loading and
  load-error states, the info alert of design D-e, the errors alert and full lock when
  `!readable || errors.length > 0`, "New field" off at `customFieldsMax` with its reason,
  actions awaiting the API (design D-c), snackbar success/error with `apiRefusalReason`,
  reload after a refused reorder.
- [x] 3.4 `app/[locale]/admin/(signed-in)/fields/page.tsx` rendering the page content.

## 4. Navigation and texts

Files: apps/web/src/components/reusable/Header/adminSections.ts, apps/web/src/locales/es/admin.json, apps/web/src/locales/en/admin.json, apps/web/src/locales/es/common.json, apps/web/src/locales/en/common.json

- [x] 4.1 Add the «Campos» section after «Categorías» (design D-a).
- [x] 4.2 Every text of the page, row, dialog and reasons under `admin:fields:*`, and
  `common:header:admin:fields`, in both locales (Spanish default; Chilean-neutral tuteo).

## 5. Tests

Files: apps/web/src/components/page/admin/fieldRules.test.ts, apps/web/src/components/page/admin/AdminFieldsPageContent.test.tsx, apps/web/src/components/page/admin/FieldFormDialog.test.tsx, apps/web/src/test/factories.ts

- [x] 5.1 `test/factories.ts`: `makeAdminUploadFields(overrides)` built from
  `test/fixtures/defaultUploadFields.json` plus a custom-field factory.
- [x] 5.2 `fieldRules.test.ts`: core locks with reason; disabled field locks required and
  report; documents not editable; region/association label only; `moveField` at the ends
  and in the middle.
- [x] 5.3 `AdminFieldsPageContent.test.tsx` (mocks `@/api/adminFields`, never `fetch`):
  lists the default fields in order; producer, crop type and production show the core
  reason and their switches are disabled; disabling `association` calls
  `setAdminFieldEnabled(token, "association", false)` and its required/report switches
  then show "enable the field first"; moving `cropType` up calls `reorderAdminFields` with
  the full order and renders the returned one; first row has no "up", last no "down";
  `errors` → alert with the error and every control disabled; cap reached → "New field"
  disabled with its reason; a refused toggle shows the API's reason; the info note about
  open tabs is shown.
- [x] 5.4 `FieldFormDialog.test.tsx`: create sends labels and type without a key; empty
  label and one-language example are blocked client-side; edit of a custom field shows
  type and key read-only and sends `updateAdminField` with labels, example, `required`
  and `inReport`; edit of `region` offers only the labels.
- [x] 5.5 Tripwires (regression guards):
  - core lock — in `fieldRules.ts`, `--find 'field.kind === "core"' --replace 'false'`
    (first occurrence) → the core-reason tests fail;
  - disabled lock — `--find '!field.enabled' --replace 'false'` in `fieldRules.ts` → the
    disabled-field test fails;
  - full order — in `AdminFieldsPageContent.tsx`, `--find 'moveField(ids, index, delta)'
    --replace 'ids'` → the reorder test fails;
  - no key sent — in `FieldFormDialog.tsx`, add the key to the create body (`--find
    'type: form.type' --replace 'type: form.type, id: "x"'`) → the create test fails.
- [x] 5.6 From `apps/web`: `pnpm exec tsc --noEmit`, `pnpm run lint`, `pnpm test` (includes
  `locales.test.ts` and `config/typeScale.test.ts`).

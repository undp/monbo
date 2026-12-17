## Context

- Admin pages follow the categories page: `AdminCategoriesPageContent`
  (`apps/web/src/components/page/admin/AdminCategoriesPageContent.tsx:27-150`) loads with
  `withToken(list…)`, shows the file's errors in an `Alert` and locks editing when
  `readable` is false (`:92-126`), and reports refusals with `apiRefusalReason`
  (`adminErrors.ts:18-23`) in the snackbar (`:77-84`). Pages are wrapped by
  `AdminPageContainer` (`title`, `subtitle`, `actions`, `AdminPageContainer.tsx:17-19`).
- Admin API clients share `request` and `AdminApiError` (`apps/web/src/api/adminLayers.ts:12-55`);
  `adminCategories.ts` is the per-resource pattern.
- Sections of the sidebar and the header menu come from `ADMIN_SECTIONS`
  (`components/reusable/Header/adminSections.ts:7-15`), read by `AdminSidebar.tsx:103` and
  `MainNavigation.tsx`; labels are `common:header:admin:*` (`locales/es/common.json:7-14`).
- Field types come from the generated schema through `interfaces/UploadField.ts:1-11`.
- Text sizes: `FONT_SIZE` in `config/typeScale.ts:3` (12, 14, 16, 20, 28, 42).
- Tests mock `@/api/admin*` and render with `AdminSessionContext`, `SnackbarContext`,
  `createTestI18n` and the theme (`AdminCategoriesPageContent.test.tsx:17-60`).

## Goals / Non-Goals

**Goals:** the page, row, dialog and sidebar entry of the proposal, driven by the API's
answers. **Non-Goals:** as the proposal.

## Decisions

### D-a. Files

- `src/api/adminFields.ts`: `listAdminFields`, `createAdminField`, `updateAdminField`,
  `setAdminFieldEnabled`, `reorderAdminFields` over `request` (paths relative to the admin
  base: `/fields`, `/fields/{key}` with `encodeURIComponent`).
- `src/interfaces/UploadField.ts`: re-export `AdminUploadFields`, `FieldCreate`,
  `FieldUpdate`, `FieldsOrderInput` from the schema.
- `src/components/page/admin/AdminFieldsPageContent.tsx`: load, list, move, toggle; opens
  the dialog.
- `src/components/page/admin/FieldRow.tsx`: one row (label, kind chip, type/key,
  up/down buttons, three switches, edit button, reasons).
- `src/components/page/admin/FieldFormDialog.tsx`: create and edit (MUI `Dialog`).
- `src/components/page/admin/fieldRules.ts`: pure functions → which controls are
  off-limits and the i18n key of each reason (`fieldLocks(field, editable)`), what the
  edit form offers per kind, `moveField(ids, index, delta)`.
- `src/app/[locale]/admin/(signed-in)/fields/page.tsx`: renders the page content.
- `adminSections.ts`: add `{ path: "/admin/fields", label: "common:header:admin:fields",
  Icon: ViewListOutlinedIcon }` after categories.
- `locales/{es,en}/admin.json` (`fields` block) and `common.json` (`header.admin.fields`).

### D-b. A dialog, not pages

Create and edit fit in a dialog (labels, type, example); categories need their own pages
for the preview. A dialog also avoids a `/admin/fields/new` route that a key `new` would
shadow.

### D-c. Server is the source of truth

Every action awaits the API and replaces the row (PUT/PATCH return the field) or the
whole list (POST appends the returned field; reorder returns the list). While one write is
pending, the moving controls are off. A 400 from a stale order reloads the list after the
snackbar.

### D-d. Reasons as visible text

Each off-limits control has its reason under it (`FormHelperText`), like the category
card's locked switch (`CategoryCard.tsx:200`). Reasons:

- core: "La app necesita este campo: sólo puedes cambiar su posición." (all three
  switches and the edit button);
- disabled field: "Activa el campo para cambiar esto." (required, report);
- `documents` edit: its column names are fixed;
- file unreadable/invalid: the page-level alert, every control off.

### D-e. Open public tabs

A fixed `Alert severity="info"` under the page title: «Los cambios se aplican a quien abra
o recargue Monbo. Una página ya abierta sigue con los campos anteriores hasta recargarla.»
*(Decided by the user at Puerta 1, 2026-12-09.)*

### D-f. Form validation

Client-side before sending: both labels 1–60 after trimming, example both languages or
neither (1–100), type chosen when creating. The API's 400/422 still shows through
`apiRefusalReason`.

## API contract

N/A: consumes the routes of `add-upload-fields-admin-api` through the generated
`schema.d.ts`.

## Data shape

N/A: no state beyond the page's own `useState`; nothing goes to `DataContext`.

## Cross-stack wiring

`@/api/adminFields` → `ADMIN_API_URL` (`config/env.ts`, existing). No new environment
variable.

## Signal tracing

N/A: the page introduces no signal another stage acts on; it renders the API's
`readable`/`errors`/`isDefault` (traced in the API change).

## Hazards (Step 2b)

- `src/components/reusable/Header/adminSections.ts`: a new section appears in both the
  sidebar and `MainNavigation`'s menu; `isInAdminSection` matches by path prefix
  (`adminSections.ts:17-19`), so `/admin/fields` can't collide with existing sections.
- `src/locales/*`: `locales.test.ts` fails on a key in only one locale.
- `src/components/page/admin/*.tsx`: `config/typeScale.test.ts` fails on any `fontSize`
  outside the six sizes.
- `src/api/schema.d.ts`: generated; never edited (contract hazard in the API change).
- `src/app/[locale]/admin/(signed-in)/fields/page.tsx`: no known hazard; same shape as
  `categories/page.tsx:1-5`.

## Risks / Trade-offs

- Moving a field one step per request: a long move is several requests. Accepted (11–21
  rows; drag-and-drop is a non-goal).
- Release before CAMPOS-9: the issue asks to hide «Campos» in a `main` release cut before
  CAMPOS-9. Not needed here: the unit merges into `feat/upload-fields`, which reaches `dev`
  only with every unit (D13).

## Alternatives rejected

- Editor pages like categories: no preview to justify them, and the `new` route issue.
- Tooltips for reasons: the spec asks for visible text, and tooltips aren't reachable on
  touch.

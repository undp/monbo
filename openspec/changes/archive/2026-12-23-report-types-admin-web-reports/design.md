## Context

Change 14, the last of the variant B batch (order in `report-types-api-read`, design "Context").

**Already in place:**
- `/admin/reports` (change 2): list (`AdminReports` with `reports`, `readable`, `errors`, `catalogueErrors`, `reportsMax`), create (unpublished, core fields only), update texts, publish, delete with tombstone; 400 `ReportRefusal` with `reports_cap` and `report_name_used`.
- `api/adminReports.ts` and the admin report types (change 13). The editor at `/admin/reports/{id}` (change 13).

**Today, in the web:**
- `ADMIN_SECTIONS` lists Layers, Categories, Fields and Usage (`apps/web/src/components/reusable/Header/adminSections.ts:8-19`); the sidebar and the header's menu read it.
- The categories page is the pattern: cards (`apps/web/src/components/page/admin/CategoryCard.tsx`), a list page that loads with `withToken` (`apps/web/src/components/page/admin/AdminCategoriesPageContent.tsx:48-60`), the shared `ConfirmDeleteModal` and `AdminIconButtons`.
- `fieldRefusals.ts` maps the field routes' coded refusals to sentences (`apps/web/src/components/page/admin/fieldRefusals.ts`).

## Goals / Non-Goals

**Goals:**
- Create, rename, publish and delete report types from the admin, with the API's rules visible before the click where possible.

**Non-Goals:**
- Reordering reports (the API keeps creation order).
- Showing rejected `reports.json` entries as cards: they are listed as errors, as the API returns them.

## Decisions

### D1. Page, cards and dialog

- `reports/page.tsx` renders `AdminReportsPageContent`, like `categories/page.tsx`.
- `AdminReportsPageContent` loads `listAdminReports`, renders one `ReportCard` per report, «Nuevo informe» in the page's actions, the note on the public selector, and `ConfirmDeleteModal` for the trash.
- `ReportCard` shows D2's content; it receives callbacks and the locks, and calls no API itself.
- `ReportFormDialog` holds the four texts, maps `report_name_used` to the name field and `reports_cap` to the dialog's alert, and returns the saved `AdminReport`. On create, the page navigates to `/admin/reports/{id}` with `localizedPath`.

- *Rejected:* one page for the list and the editor. The editor has its own route (change 13), as categories do.

### D2. What a card says

- «Pide {{count}} campos» counts `report.fields.filter(f => f.enabled).length`.
- `builtin` decides the «EUDR» chip and the locks of the switch and the trash (reason `admin:reports:locks:builtin`). Write the trash's condition exactly as `!report.builtin` in `ReportCard`.
- The publish switch shows `enabled`.

### D3. The sidebar entry

In `ADMIN_SECTIONS`, the fields entry becomes `{ path: "/admin/reports", label: "common:header:admin:reports", Icon: ViewListOutlinedIcon }`, in the same position. `common.header.admin.fields` is removed and `reports` added («Informes» / "Reports"). `isInAdminSection` then marks «Informes» on the editor's pages too, since they are under `/admin/reports/`.

### D4. Texts

A new `admin.reports` section, both locales: title «Informes» / "Reports"; subtitle «Cada informe pide sus propios datos. EUDR siempre existe; puedes crear otros para tu país.» / "Each report asks for its own data. EUDR always exists; you can create others for your country."; `new`, `count_one`/`count_other`, `editFields`, `published`, `unpublished`, `builtinChip`, `publishLabel` («Publicar el informe {{name}}»), `selectorNote` («La app muestra el selector de tipo de informe sólo cuando tu país tiene más de un informe publicado.»), `locks.builtin`, `capReached`, `form.*` (title new/edit, names, descriptions, the unpublished-and-fixed-fields note, the permanent-id note), `refusals.report_name_used`, `delete.title`, `delete.description`, the done and error snackbars, `loadError`, `invalid`, `catalogueInvalid`. Exact Spanish and English for the spec's sentences are in the spec; the coder writes the rest in the same tone and has them reviewed.

## Data shape, API contract, cross-stack wiring

- **API contract:** consumed: `/admin/reports` (change 2).
- **Cross-stack wiring:** types from `src/interfaces/UploadReport.ts` (change 13).

## Hazards

| File | Failure mode | Evidence |
|---|---|---|
| `apps/web/src/components/reusable/Header/adminSections.ts` | The header's menu and the sidebar both read this list; a renamed key in one locale only fails `locales.test.ts`. | `adminSections.ts:8-19`; `MainNavigation.test.tsx:255`, `:361`; `AdminShell.test.tsx:54` |
| `apps/web/src/app/[locale]/admin/(signed-in)/reports/page.tsx` (new) | Must sit under `(signed-in)` so the session guard applies. | `apps/web/src/app/[locale]/admin/(signed-in)/layout.tsx` |
| `apps/web/src/components/page/admin/AdminReportsPageContent.tsx` (new) | Writing while the file is unreadable or invalid could overwrite what the admin can't see. The page locks every write then, as the API also refuses. | change 2, D6 |
| `apps/web/src/components/page/admin/ReportCard.tsx` (new) | Offering the trash or the switch on the built-in report leads to a 400. Both are locked with the reason. | spec scenario "The built-in report only" |
| `apps/web/src/components/page/admin/ReportFormDialog.tsx` (new) | Sending unchanged texts on edit is harmless but noisy in the logs; only changed texts are sent. A text field must not set its own `fontSize` (type scale test). | CLAUDE.md, Web conventions |
| `apps/web/src/locales/es/admin.json`, `apps/web/src/locales/en/admin.json`, `apps/web/src/locales/es/common.json`, `apps/web/src/locales/en/common.json` | A key in one locale only fails `locales.test.ts`. | CLAUDE.md |

## Risks / Trade-offs

- [An admin publishes a report with only the fixed fields] → The card shows «Pide 5 campos» and the form says the new report starts with the fixed fields only.

## Migration Plan

None.

## Signal tracing

N/A.

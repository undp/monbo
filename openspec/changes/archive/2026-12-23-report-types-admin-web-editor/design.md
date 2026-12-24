## Context

Change 13 of the variant B batch (order in `report-types-api-read`, design "Context").

**The API (changes 2 and 3):**
- `/admin/reports/{report_id}/fields/*` has the old fields routes with the same bodies and responses, plus 404 for an unknown report and 400 for the EUDR minimum.
- `GET /admin/reports` returns `AdminReports`: each `AdminReport` has `id`, `builtin`, `enabled`, `name`, `description` and its effective `fields`, where `enabled` means "in this report".
- Creating a field from report X includes it in X only; deleting it removes it from every report.

**Today, in the web:**
- `api/adminFields.ts` calls `/fields` paths (`apps/web/src/api/adminFields.ts:13-56`).
- `AdminFieldsPageContent` loads `listAdminFields` (`apps/web/src/components/page/admin/AdminFieldsPageContent.tsx:50-60`), titles itself `admin:fields:title` (`:178-179`) and deletes with `deleteAdminField` (`:139-150`).
- `FieldFormDialog` calls `createAdminField` and `updateAdminField` (`apps/web/src/components/page/admin/FieldFormDialog.tsx:124`, `:137`).
- `fieldLocks(field, editable, fields)` decides every switch's reason (`apps/web/src/components/page/admin/fieldRules.ts:22-66`).
- The route is `apps/web/src/app/[locale]/admin/(signed-in)/fields/page.tsx`. The category editor's route checks the id's pattern and calls `notFound()` (`apps/web/src/app/[locale]/admin/(signed-in)/categories/[id]/page.tsx:9-15`).

## Goals / Non-Goals

**Goals:**
- One editor per report, with today's controls and rules.
- Show the EUDR minimum as locked switches.
- Tell the admin, before deleting, which other reports lose the field.

**Non-Goals:**
- The reports list, create, rename, publish and delete (`report-types-admin-web-reports`), and the sidebar entry.
- Any change to the field form's own rules (labels, types, examples).

## Decisions

### D1. The editor takes the report id

- `AdminFieldsPageContent` takes `reportId: string`. It loads `listAdminFields(token, reportId)` and `listAdminReports(token)` together. The report is `reports.find(r => r.id === reportId)`; when missing, the page says «Este informe no existe en tu país.» with the way back and no list.
- The title is the report's name in the admin's language; the subtitle is `admin:fields:subtitle` (reworded, D4).
- The way back is a link to `/admin/reports` labelled `admin:fields:back`.
- `FieldFormDialog` takes `reportId` and passes it to `createAdminField` and `updateAdminField`.
- Every function of `api/adminFields.ts` takes `reportId` second and builds `/reports/${encodeURIComponent(reportId)}/fields...`.

The route `reports/[id]/page.tsx` mirrors the category editor's: it checks `CATEGORY_ID_PATTERN` (the API's report id pattern is the category one, change 1) and renders `<AdminFieldsPageContent reportId={id} />`.

- *Rejected:* keeping `/admin/fields` as the EUDR editor. It needs a hard-coded `eudr` in the web and two ways to the same editor.

### D2. The EUDR minimum is a lock

`fieldLocks` takes a fourth parameter `builtinReport: boolean`. When true and the field's id is one of `EUDR_MINIMUM_IDS = ["productionDate", "production", "cropType"]`, `enabled`, `required` and `inReport` are `"admin:fields:locks:eudrMinimum"`. The list mirrors the API's `EUDR_MINIMUM` (change 3), with a comment saying so; the API still refuses a write that relaxes it.

Write the check exactly as `if (builtinReport && EUDR_MINIMUM_IDS.includes(field.id))`, before the `enableFirst` computation.

- *Rejected:* asking the API which switches are locked. The API's refusal is the guard; the list is a UI hint with one owner on each side.

### D3. The delete modal names the other reports

`alsoIn = reports.filter(r => r.id !== reportId && r.fields.some(f => f.id === key && f.enabled))`, named in the admin's language and joined with ", ". When non-empty, the modal's description adds `admin:fields:delete:alsoIn` with `{{reports}}`.

### D4. Texts

Changed keys in `admin.json`, both locales:

| Key | es | en |
|---|---|---|
| `fields.subtitle` | «Elige qué columnas pide este informe, en qué orden, cuáles son obligatorias y cuáles salen en el PDF. Los campos propios se comparten entre los informes de tu país.» | "Choose which columns this report asks for, in which order, which are required and which are printed in the PDF. Custom fields are shared by your country's reports." |
| `fields.row.enabled` | «En este informe» | "In this report" |
| `fields.row.inReport` | «Sale en el PDF» | "In the PDF" |
| `fields.row.disabled` | «No está en este informe» | "Not in this report" |
| `fields.row.enabledLabel` | «Incluir el campo {{name}} en este informe» | "Include the field {{name}} in this report" |
| `fields.row.inReportLabel` | «Mostrar el campo {{name}} en el PDF» | "Print the field {{name}} in the PDF" |
| `fields.locks.enableFirst` | «Incluye el campo en el informe para cambiar esto.» | "Include the field in the report to change this." |
| `fields.locks.startDateFirst` | «Incluye primero la fecha de producción.» | "Include the production date first." |
| `fields.capReached` | «Llegaste al límite de 10 campos propios, contando los de todos los informes.» | "You reached the limit of 10 custom fields, counting those of every report." |
| `fields.delete.description` | «Se elimina del país: la plantilla, la carga, el PDF y los exports de todos los informes dejan de pedirlo y mostrarlo. Su clave {{key}} queda reservada: ningún campo nuevo la vuelve a usar. No se puede deshacer.» | "It is deleted from the country: the template, the upload, the PDF and the exports of every report stop asking for and showing it. Its key {{key}} stays reserved: no new field reuses it. This can't be undone." |

New keys: `fields.locks.eudrMinimum` («El informe EUDR siempre pide este dato.» / "The EUDR report always asks for this data."), `fields.delete.alsoIn` («También se quita de: {{reports}}.» / "It is also removed from: {{reports}}."), `fields.back` («Informes» / "Reports"), `fields.notFound` («Este informe no existe en tu país.» / "This report doesn't exist in your country.").

`fields.title` is no longer used and is removed.

## Data shape, API contract, cross-stack wiring

- **API contract:** consumed: `/admin/reports` (change 2) and `/admin/reports/{id}/fields/*` (change 3).
- **Cross-stack wiring:** `src/interfaces/UploadReport.ts` re-exports `AdminReport`, `AdminReports`, `ReportCreate`, `ReportUpdate` and `ReportRefusal` from the generated schema; nothing is written by hand.

## Hazards

| File | Failure mode | Evidence |
|---|---|---|
| `apps/web/src/api/adminFields.ts` | An id inserted without encoding could reach another path. Ids are slugs; `encodeURIComponent` anyway, as keys are today. | `adminFields.ts:26` |
| `apps/web/src/api/adminReports.ts` (new) | Uses the shared `request` helper with the token; a call without it would 401. | `adminFields.ts:7`, `:13-14` |
| `apps/web/src/interfaces/UploadReport.ts` | A hand-written shape would drift from the API. | CLAUDE.md, "Never write an API shape by hand" |
| `apps/web/src/components/page/admin/AdminFieldsPageContent.tsx` | Loading the two lists separately can show a list for a report that turns out not to exist. The page waits for both. | `AdminFieldsPageContent.tsx:50-60` |
| `apps/web/src/components/page/admin/FieldFormDialog.tsx` | Forgetting the id on update would hit another report. It is a required prop, so `tsc` catches a missing one. | `FieldFormDialog.tsx:124`, `:137` |
| `apps/web/src/components/page/admin/fieldRules.ts` | Locking the three fields in every report would block the very thing other reports exist for. The lock needs `builtinReport`. | spec scenario "The same field in another report" |
| `apps/web/src/app/[locale]/admin/(signed-in)/reports/[id]/page.tsx` (new), `apps/web/src/app/[locale]/admin/(signed-in)/fields/page.tsx` (removed) | Until `report-types-admin-web-reports`, the sidebar's «Campos» points to a removed route (404) and nothing links to the editor. Both land in the same PR. | `apps/web/src/components/reusable/Header/adminSections.ts:15` |
| `apps/web/src/locales/es/admin.json`, `apps/web/src/locales/en/admin.json` | A key in one locale only fails `locales.test.ts`. A text with a size outside the type scale is not at stake here. | CLAUDE.md |

## Risks / Trade-offs

- [The EUDR minimum list is in two places] → The API refuses on write (change 3), so a stale web list can only show a switch that answers 400, never relax the report.

## Migration Plan

None. **Rollback:** an older admin web calls `/admin/fields`, which an older API serves.

## Signal tracing

N/A.

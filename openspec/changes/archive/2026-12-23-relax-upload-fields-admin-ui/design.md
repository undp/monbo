## Context

The admin page renders one `FieldRow` per field. Each row gets its locks from `fieldLocks(field, editable)` (`apps/web/src/components/page/admin/fieldRules.ts:18-48`, called at `AdminFieldsPageContent.tsx:232`):

- a core field is locked with `CORE_LOCK` (`fieldRules.ts:29-38`), and the row then prints its fixed state as text instead of switches (`FieldRow.tsx:96`, `:181-191`);
- a builtin or custom field gets switches; a disabled one has its required and report switches locked with `ENABLE_FIRST_LOCK` (`fieldRules.ts:39-47`).

`editableParts` decides what the edit dialog offers (`fieldRules.ts:57-63`). The kind chips come from `field.kind` (`FieldRow.tsx:138-158`), so they follow the API's new kinds without a code change. After `setAdminFieldEnabled`, `toggleEnabled` replaces only the returned field (`AdminFieldsPageContent.tsx:113-117`).

## Goals / Non-Goals

**Goals:** the four production fields are configurable on the page; `documents` reads as fixed; the end date can't be turned on without the start date, and its row never shows a stale state.

**Non-Goals:** label editing for the four fields; any change to `FieldRow.tsx`'s layout.

## Decisions

### D1. `fieldLocks` takes the field list

`fieldLocks(field, editable, fields)`: `fields` is the page's list, used only to read `productionDate`'s `enabled`. Lock rules:

- for `productionDateEnd` with the start date off, `enabled` gets `START_DATE_FIRST_LOCK = "admin:fields:locks:startDateFirst"`;
- the pencil of the four production ids gets `FIXED_NAME_LOCK = "admin:fields:locks:fixedName"`;
- `DOCUMENTS_LOCK` and its locale key are removed;
- `editableParts` offers a label only to `region` and `association`.

- *Rejected:* passing a boolean `startDateEnabled`. It leaks one field's rule into the page. The list is already in scope at the call site.

### D2. Toggling the start date reloads the list

In `toggleEnabled`, when `field.id === "productionDate"`, call `load()` (`AdminFieldsPageContent.tsx:50-56`) after the PATCH instead of `replace(updated)`. The PATCH returns only one field, and the API's effective end date changes with it (`relax-upload-fields-api`, D4).

- *Rejected:* recomputing the end date's effective flags in the browser. It duplicates the API's rule, and the duplicate can drift.

### Data shape, API contract, cross-stack wiring

N/A: the change uses the existing admin routes and types (`setAdminFieldEnabled`, `apps/web/src/api/adminFields.ts:32`).

## Hazards (Step 2b), one entry per touched file

| File | Failure mode | Evidence |
|---|---|---|
| `components/page/admin/fieldRules.ts` | A switch that sends effective values back wipes stored flags. Keep sending only the toggled flag. `field.id === "documents"` on a builtin stops type-checking once the schema changes. | PR #253 (`toggleFlag` at `AdminFieldsPageContent.tsx:126-136`); `fieldRules.ts:44`, `:59` |
| `components/page/admin/AdminFieldsPageContent.tsx` | The page-to-row wiring was untested once, so refusals named a field by its key. A row-only update leaves the end date stale. | PR #274; `AdminFieldsPageContent.tsx:62-70`, `:113-117` |
| `locales/es/admin.json`, `locales/en/admin.json` | Translation parity fails on a key in only one locale. A removed key still referenced shows the raw key. | `apps/web/src/locales/locales.test.ts` (CLAUDE.md, "Testing") |
| `components/page/admin/fieldRules.test.ts`, `AdminFieldsPageContent.test.tsx` | They pin `documents` as builtin (`fieldRules.test.ts:44-46`, `:65-69`; `AdminFieldsPageContent.test.tsx:161-168`, `:176-178`) and the old legend (`:191-198`). They change with the behaviour. | cited lines |

## Risks / Trade-offs

- [The reload after toggling the start date costs one extra GET.] → It only happens on that switch.
- [The copy is the planner's proposal.] → It is listed in the deliverable for the user's review. It is i18n-only and cheap to change.

## Signal tracing

N/A: no signal between pipeline stages.

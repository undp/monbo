## Context

This is change 3 of the variant B batch (order in `report-types-api-read`, design "Context"). It depends on:
- `report-types-api-read`: `parse_reports`, `report_fields` and `effective_reports` in `apps/api/app/modules/layers/reports.py`;
- `report-types-api-admin-reports`: `LayerStore.update_reports` and `ReportsUnreadable` in `apps/api/app/modules/layers/store.py`.

Today `apps/api/app/modules/admin/fields.py` holds every field admin route. They are mounted at `/admin/fields` (`apps/api/app/modules/admin/__init__.py:21-23`).

| Route | Function | Lines |
|---|---|---|
| `GET` | `list_fields` | `admin/fields.py:367-374` |
| `POST` | `create_field` | `admin/fields.py:377-428` |
| `PUT ""` | `reorder_fields` | `admin/fields.py:449-486` |
| `PUT /{key}` | `update_field` | `admin/fields.py:489-551` |
| `PATCH /{key}` | `set_field_enabled` | `admin/fields.py:554-581` |
| `DELETE /{key}` | `delete_field` | `admin/fields.py:584-609` |

**Shared helpers:**
- `_find` (`:314`), `_refuse_core` (`:321`), `_replace` (`:328`), `_check_label_free` (`:257`), `_check_required_pair` (`:431-446`);
- every write goes through `_write` → `LayerStore.update_fields` (`admin/fields.py:341-351`, `store.py:602-639`), which works on raw entries and raises `FieldsUnreadable` or `FieldsInvalid` (→ 409).

The admin tests use those paths throughout `apps/api/tests/modules/admin/test_fields.py`. Some relax the production fields in `fields.json`, which the EUDR minimum forbids from now on:
- `:479-490` enable the end date with the start date disabled;
- `:496-518` the required pair;
- `:546-571` disable and re-enable, and production optional.

## Goals / Non-Goals

**Goals:**
- Every field admin route acts on one report: `eudr` on `fields.json`, any other on its `reports.json` entry plus the shared catalogue.
- Field definitions stay shared; creation and deletion are catalogue-wide.
- The EUDR minimum can't be relaxed by the admin.

**Non-Goals:**
- Enforcing the EUDR minimum when reading a hand-edited `fields.json`. That is `report-types-api-parse`, D1, where the parse tests move to a non-EUDR report in the same change.
- The admin web (changes 9 and 10).
- Moving a field between reports, or copying a report.

## Decisions

### D1. One router, mounted per report

The router keeps its module and functions. It is mounted with `prefix="/admin/reports/{report_id}/fields"`, and every route function gains `report_id: ReportId` (`Annotated[str, Path(pattern=REPORT_ID_PATTERN)]`). The `/admin/fields` mount is removed: no alias, since the admin web is the only client and ships in the same release.

A `_ReportScope` helper, `_scope(session, report_id)`, resolves the target:
- `eudr` → `kind="eudr"`;
- a live, valid stored report → `kind="stored"` with its raw entry;
- anything else → 404 "Report not found".

The catalogue is always `store.read_fields()` / raw `fields.json`.

### D2. Where each part of a write goes

| Route | `eudr` | another report |
|---|---|---|
| `POST` (create) | `update_fields`: append the custom entry enabled (as today) | `update_fields`: append the custom entry with `"enabled": false`; then `update_reports`: append `{"id": key, "enabled": true, "required": false, "in_report": true}` to the report's `fields` |
| `PUT /{key}` flags | `update_fields` | `update_reports` on the report's entry for `key` (added if absent, `enabled` as computed) |
| `PUT /{key}` label/example | `update_fields` | `update_fields` (catalogue, shared) |
| `PATCH /{key}` | `update_fields` | `update_reports`: set `enabled`; an unlisted key is appended at the end |
| `PUT ""` (order) | `update_fields` (as today) | `update_reports`: `fields` rewritten in `order`, each listed; a field out of the report written as `{"id": x, "enabled": false}`; existing flags kept |
| `DELETE /{key}` | `update_fields` (tombstone) | `update_fields` (tombstone); then `update_reports`: remove `key` from every report entry's `fields` |

The `DELETE` of either column also runs the cascade over every report, so deleting from EUDR's editor also strips the key from the other reports.

Both writes run inside `with store.locked():`, an `RLock`, so `update_fields` and `update_reports` re-enter it. `fields.json` is always written first (spec `report-types`, "Writes of a report's fields").

- *Why that order:* if the second write fails, the state is still valid. A created field stays out of the report. A deleted key still listed by a report is dropped on read (`report-types-api-read`, D3).

The label and type checks (`_check_label_free`, the cap, `_check_required_pair`) read the catalogue's effective list, `parse_fields(raw).fields`, because labels are catalogue-wide. The flag checks read the report's effective list, `report_fields(...)`.

- *Rejected:* one combined file write. Two files can't be replaced atomically together on SMB, and the order above makes a half-write harmless.

### D3. The EUDR minimum, refused on write

`EUDR_MINIMUM = frozenset({"productionDate", "production", "cropType"})` lives in `layers/reports.py`. On `eudr`:
- `PATCH` with `enabled: false` on one of them answers 400 `"'<key>' is part of the EUDR minimum: it stays enabled, required and in the report"`;
- so does `PUT` with `required: false` or `inReport: false`.

It is a string `detail`, because the UI locks those switches (`report-types-admin-web-editor`). Write the check exactly as `if scope.kind == "eudr" and key in EUDR_MINIMUM and relaxes:`, where `relaxes` is true when the body turns off any of the three flags.

The same bodies are accepted in another report.

### D4. Membership is `enabled`

A report's field is "in the report" when it is enabled there. So:
- adding an existing catalogue field to a report is `PATCH {enabled: true}`, which appends it last when unlisted;
- removing it is `PATCH {enabled: false}`;
- the stored `required` and `in_report` are kept, as today (`admin/fields.py:554-581`).

### D5. Responses

Every route answers as today, but for the report:
- `AdminUploadFields` for list, reorder and delete;
- `UploadField` for edit and toggle;
- `CustomUploadField` for create.

`AdminUploadFields.fields` is the report's effective list. `isDefault`, `readable` and `errors` describe the catalogue (`fields.json`), unchanged, and `customFieldsMax` stays 10.

## Data shape, API contract, cross-stack wiring

- **Data shape:** the report entry's `fields` of `report-types-api-read`, D2. This change writes it.
- **API contract:** the routes of the table in Context, under `/admin/reports/{report_id}/fields`, with the same bodies, responses and status codes. New: 404 for an unknown report, 400 for the EUDR minimum, and 409 when `reports.json` is unreadable for a non-EUDR write.
- **Cross-stack wiring:** `schema.d.ts` paths change. The admin web (`apps/web/src/api/adminFields.ts:13-56`) still calls `/fields` until `report-types-admin-web-editor` moves it.

## Hazards

| File | Failure mode | Evidence |
|---|---|---|
| `apps/api/app/modules/admin/fields.py` | A write rebuilt from the validated list drops tombstones (frees deleted keys); a label check against the report's list instead of the catalogue lets two fields share a label. | `docs/maps.md` "How a write touches the file" (writes start from raw entries); `admin/fields.py:257-297` |
| `apps/api/app/modules/admin/fields.py` | The date coherence refusals must read the *report's* flags, or a non-EUDR report gets EUDR's answer. | `admin/fields.py:431-446` (reads `effective`) |
| `apps/api/app/modules/admin/__init__.py` | A mount outside `module_router` skips `check_origin`. | `admin/__init__.py:11-12` |
| `apps/api/app/modules/layers/reports.py` | A cascade that leaves a deleted key in a report would make that report invalid if the key were not a tombstone. The read side drops tombstoned keys (change 1, D3), so a half-write is safe. | `report-types-api-read` design D3 |
| `apps/api/openapi.json`, `apps/web/src/api/schema.d.ts` | Stale generated files fail CI. | CLAUDE.md |
| `apps/api/tests/modules/admin/test_fields.py` | The tests that relax production fields in `fields.json` (`:479-571`) assert behaviour EUDR no longer allows. They must move to a non-EUDR report, not be deleted. | `tests/modules/admin/test_fields.py:479-571` |
| `apps/api/tests/modules/admin/test_report_fields.py` (new) | None known. | — |

## Risks / Trade-offs

- [The admin deletes a custom field used by another report.] → The cascade removes it there too. The editor's confirmation names those reports (`report-types-admin-web-editor`).
- [Two-file writes are not atomic.] → `fields.json` goes first, and both half-states are valid (D2).
- [Removing `/admin/fields` breaks an admin tab open across the deploy.] → Its next action gets 404 and the page shows the API's reason. A reload loads the new admin.

## Migration Plan

No data migration. **Rollback:**
- older releases serve `/admin/fields` on `fields.json` again, the EUDR report;
- fields created only for other reports show there as disabled custom fields, and count toward the 10, as they do now.

## Signal tracing

N/A: no marker, verdict or state that another stage acts on.

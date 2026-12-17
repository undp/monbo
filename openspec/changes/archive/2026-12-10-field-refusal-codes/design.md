## Context

The field admin routes refuse with `HTTPException(400, detail=<English str>)` through `_bad_request` (`apps/api/app/modules/admin/fields.py:168-169`). The label rules live in `_check_geo_name` (`:225-235`) and `_check_label_free` (`:238-265`): line break (`:249`), a fixed template header of another field (`:254`), a geo file name of another field or a name the exports write (`:229`, `:233`), another field's label (`:263`), another custom field's key (`:265`). `create_field` adds the cap (`:365`) and calls `_check_label_free` (`:368`); `update_field` calls it for a new label (`:460`) and for a restored default label (`:482`).

The geo import already answers a structured error: `ImportIssue` (`apps/api/app/models/farms.py:151-160`, `code`, `message`, `params`) as `detail`, declared with `responses={400: {"model": ImportErrorResponse}}` (`apps/api/app/modules/farms/router.py:79-91`), and the web translates it by code (`GeoImportRequestError`, `apps/web/src/api/farms.ts:31-54`).

On the web, admin clients throw `AdminApiError(status, detail: unknown)` (`apps/web/src/api/adminLayers.ts:12-35`), and `apiRefusalReason` (`apps/web/src/components/page/admin/adminErrors.ts:18-23`) returns the detail only when it is a string. `FieldFormDialog` stores that string in `refusal` (`FieldFormDialog.tsx:95,137`) and shows «saveError + admin:layers:refused» (`:163-168`). The dialog doesn't receive the country's fields (`AdminFieldsPageContent.tsx:237-241`). The core labels are in `_DEFAULT_LABELS` (`apps/api/app/modules/layers/fields.py:142-155`), e.g. `production` = «Producción» / «Production».

## Goals / Non-Goals

**Goals:** no English in the field form for the refusals an admin meets in normal use; the other field named by its label.

**Non-Goals:** other admin pages; refusals the UI prevents; which labels are refused.

## Decisions

1. **Same shape as `ImportIssue`.** A new `FieldRefusal` model in `apps/api/app/modules/admin/models.py`: `code: Literal["label_line_break", "label_fixed_header", "label_geo_name", "label_export_name", "label_used", "label_is_key", "custom_fields_cap"]`, `message: str`, `params: dict[str, str | int]` (default empty, `json_schema_serialization_defaults_required=True`), and `FieldRefusalResponse(detail: FieldRefusal | str)`. A helper `_refusal(code, message, **params)` in `fields.py` returns `HTTPException(400, detail=FieldRefusal(...).model_dump())`; the seven call sites use it with the same English `message` they send today. `POST ""` and `PUT "/{key}"` declare `responses={400: {"model": FieldRefusalResponse}}`.
   - *Rejected — reusing `ImportIssue`:* it belongs to the farms import and its `code` is a free string; a `Literal` documents the codes in the contract.
   - *Rejected — translating in the API (Accept-Language):* the API has no i18n; the web owns every user-facing text (`CLAUDE.md`, «All user-facing text goes through i18next»).
2. **Params.** `field` is the other field's key (`owner`, `other["id"]`); `name` is the clashing name as the code spells it (`original` from `_GEO_NAME_OWNERS`, and for a fixed header the first name of the owner column's `READER_HEADER_NAMES` entry that matched); `max` is `CUSTOM_FIELDS_MAX`. The owner `country` (the old template's «País») has no field: the web shows its key as is, which only happens for that legacy header.
3. **Web translation.** A pure helper `fieldRefusalMessage(error, t, fields, language): string | null` (new file `apps/web/src/components/page/admin/fieldRefusals.ts`) returns the sentence of a known code (keys `admin:fields:refusals:<code>`), with `field` replaced by the label of that key in `fields` for the admin's language (`localizedText`), or null. `FieldFormDialog` gets a `fields: UploadField[]` prop (passed by `AdminFieldsPageContent`), and on a refusal shows `saveError + " " + message` when the helper returns one, and today's text otherwise. `custom_fields_cap` reuses `admin:fields:capReached`'s sentence through its own key.
4. **Sentences** (es / en):
   - `label_line_break`: «El nombre no puede tener saltos de línea.» / «The name can't have line breaks.»
   - `label_fixed_header`: «{{name}}» es un encabezado fijo de la plantilla (campo «{{field}}»). Elige otro nombre. / «{{name}}» is a fixed template header (field «{{field}}»). Choose another name.
   - `label_geo_name`: «{{name}}» es el nombre con que la app lee «{{field}}» en los archivos geográficos. Elige otro nombre. / «{{name}}» is the name the app reads «{{field}}» with in geo files. Choose another name.
   - `label_export_name`: «{{name}}» es un nombre que las exportaciones escriben por su cuenta. Elige otro nombre. / «{{name}}» is a name the exports write on their own. Choose another name.
   - `label_used`: El campo «{{field}}» ya usa este nombre. Elige otro nombre. / The field «{{field}}» already uses this name. Choose another name.
   - `label_is_key`: Este nombre es la clave del campo «{{field}}». Elige otro nombre. / This name is the key of the field «{{field}}». Choose another name.
   - `custom_fields_cap`: the same sentence as `admin:fields:capReached`, with `{{max}}`.

**API contract.** `POST /admin/fields` and `PUT /admin/fields/{key}`: 400 body `{"detail": FieldRefusal | string}`. Status codes and success bodies don't change. `openapi.json` and `schema.d.ts` regenerate with `pnpm contracts`, committed with the model.

**Cross-stack wiring.** The API emits `detail.code`; the web's `AdminApiError.detail` carries it unchanged (`adminLayers.ts:25`); `fieldRefusalMessage` reads it. The web types the detail from `components["schemas"]["FieldRefusal"]` in `schema.d.ts`, re-exported from `interfaces/`.

**Signal tracing:** the code is a signal between the API and the web, not between pipeline stages. Emitter: `fields.py` `_refusal`. Consumer: `fieldRefusalMessage`, which shows a translated sentence instead of the English text. State change: none (the dialog stays open, as today). External record: N/A — nothing is logged beyond today's request log.

## Hazards (Step 2b)

- `apps/api/app/modules/admin/fields.py` — the label checks run in a fixed order (line break, header, geo, used, key); changing the order changes which code a label gets. Keep it. Evidence: #253, #268.
- `apps/api/tests/modules/admin/test_fields.py` — many assertions read `response.json()["detail"]` as a string (`:187,199,212,218,430,442,530,542,568,591,604,652,653,716,732,815`); the label and cap ones must move to `detail["code"]`/`detail["params"]`/`detail["message"]`, the others stay. Evidence: #253.
- `apps/api/openapi.json`, `apps/web/src/api/schema.d.ts` — generated; CI fails both jobs when stale. Evidence: `CLAUDE.md` «Changing a contract».
- `apps/web/src/components/page/admin/FieldFormDialog.tsx` — the string-detail path (`FieldFormDialog.test.tsx:113`) must keep working. Evidence: #253.
- `apps/web/src/components/page/admin/adminErrors.ts` — shared by categories and layers: not changed.
- `apps/web/src/locales/{es,en}/admin.json` — parity test; also touched by the first change of this batch and by PR #273, different keys.

## Risks / Trade-offs

- [A client that read `detail` as a string for these refusals] → The only client is this web; its other pages don't call the field routes.
- [A new label rule added later without a code] → It stays a string and the web falls back to today's text; the requirement lists the codes, so a reviewer sees the gap.

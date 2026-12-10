## Why

When the admin creates or renames a field with a name the app already uses, the dialog shows Spanish and English mixed: «No se pudo guardar el campo. El servidor no permitió el cambio: The label is a geo file attribute name of field 'production'». The API's reason is English free text, and it names the other field by its key (`production`), which the admin never sees. These are refusals the UI can't prevent (they depend on the country's other fields and on fixed names), so the admin meets them in normal use.

## What Changes

- The field admin routes answer a label refusal and the custom-field cap with a structured `detail`: `{ code, message, params }`, the shape the geo file import already uses (`ImportIssue`). `message` keeps today's English text as a fallback.
- Codes: `label_line_break`, `label_fixed_header`, `label_geo_name`, `label_export_name`, `label_used`, `label_is_key`, `custom_fields_cap`. Params name the other field by its key (`field`), the clashing name as written in the app (`name`) and the cap (`max`).
- The field form translates the code in the admin's language, names the other field by its label in that language, and drops the «El servidor no permitió el cambio:» prefix for these. Example: «No se pudo guardar el campo. «CANTIDAD» es el nombre con que la app lee «Producción» en los archivos geográficos. Elige otro nombre.»
- A refusal without a known code keeps today's behaviour.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `upload-fields`: two added requirements, «Coded refusals of the field admin routes» (API) and «Translated field refusals» (web).

## Impact

- API: `apps/api/app/modules/admin/fields.py`, `apps/api/app/modules/admin/models.py`, `apps/api/tests/modules/admin/test_fields.py`.
- Contract: the 400 response of `POST /admin/fields` and `PUT /admin/fields/{key}` is declared; `apps/api/openapi.json` and `apps/web/src/api/schema.d.ts` regenerate (`pnpm contracts`).
- Web: `apps/web/src/components/page/admin/FieldFormDialog.tsx`, a helper for the translation, `AdminFieldsPageContent.tsx` (passes the fields to the dialog), `locales/{es,en}/admin.json`, and their tests.

## Non-goals

- Categories, layers, rasters, login and usage keep their English free-text refusals (a later change).
- Field refusals the UI already prevents (a core field, a type change, a builtin without a label, a bad order, a builtin deletion) keep their string `detail`.
- No change to which labels are refused.

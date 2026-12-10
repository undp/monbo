Groups 1 and 2 write disjoint files; group 3 regenerates the contract after group 1.

## 1. API: coded refusals

Files: apps/api/app/modules/admin/models.py, apps/api/app/modules/admin/fields.py, apps/api/tests/modules/admin/test_fields.py

- [x] 1.1 Add `FieldRefusal` and `FieldRefusalResponse` to `models.py` (design decision 1).
- [x] 1.2 Add `_refusal(code, message, **params)` in `fields.py` and use it at the seven call sites (line break, fixed header, geo name, export name, used, key, cap) with today's English messages and the params of design decision 2. Keep the order of the checks. Declare `responses={400: {"model": FieldRefusalResponse}}` on `create_field` and `update_field`.
- [x] 1.3 Update the existing `test_fields.py` assertions on those seven refusals to read `detail["code"]`, `detail["params"]` and `detail["message"]`; leave the other refusals' string assertions as they are.
- [x] 1.4 Add tests: one per code with its params (CANTIDAD → `label_geo_name`, `{"field": "production", "name": "CANTIDAD"}`; a repeated custom label → `label_used`; the cap → `custom_fields_cap`, `max` 10; …), and one that a type change still answers a string `detail`. **Fix tripwire** (red pre-change: `detail` is a string). Mutant: `--find 'code="label_geo_name"' --replace 'code="label_used"'` (adjust to the exact literal) → red.

## 2. Web: translate the coded refusals

Files: apps/web/src/components/page/admin/fieldRefusals.ts, apps/web/src/components/page/admin/fieldRefusals.test.ts, apps/web/src/components/page/admin/FieldFormDialog.tsx, apps/web/src/components/page/admin/FieldFormDialog.test.tsx, apps/web/src/components/page/admin/AdminFieldsPageContent.tsx, apps/web/src/interfaces/UploadField.ts, apps/web/src/locales/es/admin.json, apps/web/src/locales/en/admin.json

- [x] 2.1 Re-export `FieldRefusal` from `schema.d.ts` in `interfaces/` (next to the upload field types).
- [x] 2.2 Add the `admin:fields:refusals:*` keys (design decision 4) in `es` and `en`.
- [x] 2.3 Add `fieldRefusalMessage` in `fieldRefusals.ts` (design decision 3).
- [x] 2.4 `FieldFormDialog` gets `fields: UploadField[]`; `AdminFieldsPageContent` passes the loaded list. On a refusal, show «saveError + message» for a known code, today's text otherwise.
- [x] 2.5 Tests in `fieldRefusals.test.ts`: each code in `es` with the field named by its label; `field` not in the list → its key; unknown code and string detail → null. **Fix tripwire.** Mutant: `--find 'localizedText(' --replace '((x) => x.es)(' ` on the field-label lookup (adjust to the literal) → red on the English case.
- [x] 2.6 Tests in `FieldFormDialog.test.tsx`: the Spanish geo-name scenario of the spec shows no English; the English `label_used` scenario; an unknown code shows the translated sentence plus the API message; the existing string-detail test stays green (**regression guard**, mutant: make the dialog ignore a string detail → red).

## 3. Contract

Files: apps/api/openapi.json, apps/web/src/api/schema.d.ts

- [x] 3.1 Run `pnpm contracts` from the root and commit both generated files with the model.

## 4. Close

- [ ] 4.1 From `apps/api`: `uv run pytest tests/modules/admin/test_fields.py`, `uv run ruff check .`, `uv run black --check .`, `uv run mypy app`, `uv run python -m app.openapi --check`. From `apps/web`: `pnpm exec vitest run src/components/page/admin src/locales`, `pnpm exec tsc --noEmit`, `pnpm run lint`.

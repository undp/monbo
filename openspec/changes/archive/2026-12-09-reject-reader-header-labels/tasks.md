## 1. API and fixture

Files: apps/api/app/modules/admin/fields.py, apps/api/tests/modules/admin/test_fields*.py, apps/web/src/test/fixtures/readerHeaderNames.json, apps/web/src/utils/templateHeaders.test.ts

- [x] 1.1 `readerHeaderNames.json` from `headerKeywordsMappings` (exact strings).
- [x] 1.2 `READER_HEADER_NAMES`, the column → field id map and the new `_normalized` (design decisions 1-2).
- [x] 1.3 `_check_label_free` rejects another field's fixed header before the label check.
- [x] 1.4 API tests (fix tripwire, red before 1.3): creating "Asociación" after renaming `association` → 400 naming `association`; "  país " → 400 naming `country`; `region` labelled "Región"/"Region" → saved; "Lote  A" next to "Lote A" → 400; restoring `region`'s default label still works. Mutant: drop the own-column exception.
- [x] 1.5 API parity test against the fixture (skip without `apps/web`); web test `headerKeywordsMappings` equals the fixture. Mutant: change one name in the fixture.
- [x] 1.6 Update existing API tests whose setup now hits the new rule, without changing what they assert.
- [x] 1.7 Run `uv run pytest tests/modules/admin`, `uv run ruff check .`, `uv run black --check .`, `uv run mypy app` from `apps/api`, and the web test file.

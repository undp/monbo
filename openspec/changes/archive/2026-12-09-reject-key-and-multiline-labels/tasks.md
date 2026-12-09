## 1. API

Files: apps/api/app/modules/admin/fields.py, apps/api/tests/modules/admin/test_fields.py

- [x] 1.1 `_check_label_free` rejects another custom field's key and labels with line breaks (design decisions 1-2).
- [x] 1.2 Tests (fix tripwire, red before 1.1): `lote` relabelled "Parcela", then creating "Lote" or " LOTE " → 400 naming `lote`; putting `lote` with label "lote" → saved; "Lote\nA" and "Lote\r\nA" in `es` or `en` → 400 on create and on edit. Mutant: drop the key comparison.
- [x] 1.3 Run `uv run pytest tests/modules/admin`, `uv run ruff check .`, `uv run black --check .`, `uv run mypy app` from `apps/api`.

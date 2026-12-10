## 1. API

Files: apps/api/app/modules/admin/fields.py, apps/api/tests/modules/admin/test_fields.py

- [x] 1.1 `create_field` adds each other field's normalized es and en label to the taken keys.
- [x] 1.2 Test: rename a custom field to "Variedades", create "Variedades de café", and its key is not `variedades`. Mutant: drop the labels from the taken keys.
- [x] 1.3 Run `uv run pytest tests/modules/admin`, `uv run ruff check .`, `uv run black --check .`, `uv run mypy app` from `apps/api`.

Tripwires: every test below is a **regression guard** for new code (the module does not exist
pre-change), falsified by its named mutant on the post-change tree, except 4.2, a **fix tripwire**
observed red on the pre-change tree. Keep the mutated lines literally as written in the task, so
`falsify.mjs --find/--replace` matches.

## 1. Fill rule and local command

Globs: apps/api/app/modules/layers/coverage_periods.py, apps/api/tests/modules/layers/test_coverage_periods.py

- [x] 1.1 Create `apps/api/app/modules/layers/coverage_periods.py` with `POST_BASELINE_DATASETS`, `FieldChange`, `fill_periods`, `fill_root` and `main` (design D1). Must contain these literal lines: `POST_BASELINE_DATASETS = frozenset({"gfw.json", "tmf.json"})`, `start = current_start if current_start is not None else date(start_year, 1, 1)`, `if changes and not dry_run:`. Logging through `app/config/logger.py` for warnings; changes printed with the injected `log`. Module docstring with the usage line like `seed.py`.
- [x] 1.2 Tests in `apps/api/tests/modules/layers/test_coverage_periods.py` for `fill_periods`: national layer filled (2020/2023 → `2020-01-01`/`2023-12-31`); GFW and TMF with `null` period → `2021-01-01`/`2023-12-31` (mutant: `--find 'frozenset({"gfw.json", "tmf.json"})' --replace 'frozenset()'`); set `period_start` kept and only `period_end` filled (mutant: `--find 'start = current_start if current_start is not None else date(start_year, 1, 1)' --replace 'start = date(start_year, 1, 1)'`); non-temporal (`null` years) untouched; invalid years, invalid stored date and inverted result (e.g. GFW 2020→2020) untouched with a warning; input list not mutated; missing keys treated as `null`.
- [x] 1.3 Tests for `fill_root` on a per-country `tmp_path` root (built with `LayersRoot` / `add_country` / `write_index` like `test_migrate_countries.py`) and on a flat root: changes written and printed with country + layer id + field; second run reports no changes and leaves the file's mtime untouched; `--dry-run` leaves every index byte-for-byte equal (mutant: `--find 'if changes and not dry_run:' --replace 'if changes:'`); defaults are not written back (no `enabled`/`version`/`category_id` keys appear in an entry that lacked them); `main(["--root", ..., "--dry-run"])` returns 0.

## 2. Share command

Globs: apps/api/app/modules/layers/azure_periods.py, apps/api/tests/modules/layers/test_azure_periods.py

- [x] 2.1 Create `apps/api/app/modules/layers/azure_periods.py` (design D3): `IndexChanged`, `IndexLeased`, `run`, `publish_index`, `main` (`run [--dry-run]`, `break-stale-lease --country CC`). SDK imports only inside `main`. Must contain the literal line `if index.get_file_properties().etag != expected_etag:` and `if changed and not dry_run:`. Validate country codes with `is_country_folder_name` before building paths.
- [x] 2.2 Tests in `apps/api/tests/modules/layers/test_azure_periods.py` with fake share/file/lease classes (pattern of `tests/modules/admin/test_azure_registry.py`, no network): changed countries uploaded under the lease with the `write_index` byte format; unchanged country not uploaded; dry run uploads nothing (mutant: `--find 'if changed and not dry_run:' --replace 'if changed:'`); ETag changed between download and upload → that country not uploaded, the next one is, `run` returns 1 (mutant: `--find 'if index.get_file_properties().etag != expected_etag:' --replace 'if False:'`); existing lease → `IndexLeased` reported with the unlock hint and the lease released for the others; lease always released after an upload error.

## 3. Operator subcommand

Files: tools/layers-ops/layers-ops.sh, tools/layers-ops/README.md

- [x] 3.1 Add `periods [--dry-run]` and `periods unlock CC` to `tools/layers-ops/layers-ops.sh` (design D4): usage header, main `case`, a `periods()` function that selects the subscription, gets the storage key and runs `python -m app.modules.layers.azure_periods` with `uv run --quiet --group azure --directory "$REPO_ROOT/apps/api"`; `unlock` asks to type `unlock` first. Failure of the Python command → `die`.
- [x] 3.2 Document both in `tools/layers-ops/README.md` (one usage line each and a bullet: fill-only, GFW/TMF exception, run `--dry-run` first at every release).
- [x] 3.3 Not automatically testable (needs a real share and `az`): `bash -n tools/layers-ops/layers-ops.sh` passes and `tools/layers-ops/layers-ops.sh` with no arguments prints the usage including `periods`. Manual check on dev: `periods --dry-run` lists the expected changes.

## 4. Repo index

Files: apps/api/app/maps/index.json, apps/api/tests/modules/layers/test_store.py, apps/api/tests/modules/layers/test_coverage_periods.py

- [x] 4.1 Fill `period_start` / `period_end` by hand in `apps/api/app/maps/index.json`, keeping the file's formatting: id 2 `2020-01-01`/`2022-12-31`, ids 3 and 4 `2020-01-01`/`2023-12-31`, id 5 `2021-01-01`/`2022-12-31`. GFW and TMF unchanged.
- [x] 4.2 Fix tripwire: update `test_the_git_tracked_layers_serve_their_coverage` in `apps/api/tests/modules/layers/test_store.py` to expect those periods (and `datasetVersion`/`datasetReleaseDate` `null`) for ids 2–5; observe it red before 4.1.
- [x] 4.3 Regression guard in `test_coverage_periods.py`: read the raw repo `app/maps/index.json`, drop `period_start` / `period_end` from every entry whose `attributes_filename` is not in `POST_BASELINE_DATASETS`, run `fill_periods`, and assert every entry's period equals the repo's (so the hand-filled index is exactly what the rule derives), and that `fill_periods` over the untouched repo index reports no changes and no warnings. `fill_periods` must contain the literal `date(compared_against, 12, 31)`; mutant: `--find 'date(compared_against, 12, 31)' --replace 'date(compared_against, 12, 30)'`.

## 5. Verification

- [ ] 5.1 From `apps/api`: `uv run pytest tests/modules/layers tests/modules/admin/test_azure_registry.py`, `uv run ruff check .`, `uv run black --check .`, `uv run mypy app`, `uv run python -m app.openapi --check` (must report no diff: no contract change).
- [x] 5.2 Run `uv run python -m app.modules.layers.coverage_periods --root app/maps --dry-run` and confirm it reports no changes after 4.1.

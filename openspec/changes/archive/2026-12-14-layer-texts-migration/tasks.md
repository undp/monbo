The groups are disjoint. Group 3 writes only the 12 data files, which are the output of the command from group 1. Run the Python commands from `apps/api`. 21 files in all (see design Decision 5).

## 1. Cleaner and flat driver

Files: apps/api/app/modules/layers/layer_texts.py

- [x] 1.1 Create `layer_texts.py` per design Decision 1: `OBSOLETE_ATTRIBUTES`, `TRAILING_YEARS`, `TextChange`, `clean_attributes`, `CleanReport`, `clean_root` and `main`. The lines marked "exactly" in the design are verbatim. Add a module docstring with the usage line, as in `coverage_periods.py:1-9`.

## 2. Share driver and ops

Files: apps/api/app/modules/layers/azure_layer_texts.py, apps/api/app/modules/layers/azure_periods.py, tools/layers-ops/layers-ops.sh, tools/layers-ops/README.md

- [x] 2.1 `azure_periods.py`: add `publish_file` and make `publish_index` delegate to it, per design Decision 2. The messages of `publish_index` stay byte-identical.
- [x] 2.2 Create `azure_layer_texts.py` per design Decision 1 (`ATTRIBUTES_PATH`, `share_attributes_path`, `_is_not_found`, `_attributes_bytes`, `run`, `main`). It reuses `_registered_codes`, `_download_index`, `publish_file`, `IndexChanged` and `IndexLeased` from `azure_periods`.
- [x] 2.3 `layers-ops.sh`: add `texts()` (design Decision 3), accept `texts` in the dispatch (`:232-235`), add both usage lines to the header (`:7-15`), and widen the `sed -n` range at `:228` to the new header's last line. Not testable automatically (needs `az` and a share): `bash -n tools/layers-ops/layers-ops.sh` passes, and running it with no arguments prints the usage including `texts [--dry-run]` and `texts unlock`.
- [x] 2.4 `tools/layers-ops/README.md`: add the two command lines to the code block and a bullet: what `texts` changes (aliases without years; `resolution`, `contentDate`, `publishDate` deleted), that it never touches `index.json`, `--dry-run` first, run before the deploy that brings the release, and rerun/unlock on a failure.

## 3. Repo data

Files: apps/api/app/maps/metadata/attributes/es/gfw.json, apps/api/app/maps/metadata/attributes/es/tmf.json, apps/api/app/maps/metadata/attributes/es/ecuador.json, apps/api/app/maps/metadata/attributes/es/ecuador2.json, apps/api/app/maps/metadata/attributes/es/ideam.json, apps/api/app/maps/metadata/attributes/es/costa_rica_mocupp.json, apps/api/app/maps/metadata/attributes/en/gfw.json, apps/api/app/maps/metadata/attributes/en/tmf.json, apps/api/app/maps/metadata/attributes/en/ecuador.json, apps/api/app/maps/metadata/attributes/en/ecuador2.json, apps/api/app/maps/metadata/attributes/en/ideam.json, apps/api/app/maps/metadata/attributes/en/costa_rica_mocupp.json

- [x] 3.1 Run `uv run python -m app.modules.layers.layer_texts --root app/maps --dry-run`: it lists 6 aliases × 2 languages and the three keys of each of the 12 files, with no warning. Then run it without `--dry-run`, and run it a third time: "changed 0 field(s)". Don't edit the files by hand.

## 4. Tests

Files: apps/api/tests/modules/layers/test_layer_texts.py, apps/api/tests/modules/layers/test_azure_layer_texts.py, apps/api/tests/modules/layers/azure_fakes.py, apps/api/tests/modules/layers/test_azure_periods.py

- [x] 4.1 **Fix tripwire** (`test_layer_texts.py`, `test_the_git_tracked_attributes_are_clean`): for every `app/maps/metadata/attributes/*/*.json`, no key of `OBSOLETE_ATTRIBUTES` is present and `ALIAS_YEAR` doesn't match the alias. The aliases are exactly GFW, TMF, MAATE, MAATE, IDEAM and MOCUPP, and `name`/`source` equal their values before the run (pin `gfw.json` es: "Global Forest Watch"). Red before 3.1.
  Mutant: `falsify.mjs --file apps/api/app/maps/metadata/attributes/es/gfw.json --find '"alias": "GFW",' --replace '"alias": "GFW 2020-2023",' --test apps/api/tests/modules/layers/test_layer_texts.py`
- [x] 4.2 **Fix tripwire** (`test_layer_texts.py`, parametrized `clean_attributes`): "GFW 2020-2023" → "GFW", "MOCUPP (2021–2022)" → "MOCUPP", "IDEAM 2023" → "IDEAM", "TMF 2020 / 2023" → "TMF"; "Sentinel-2", "GFW" and "26 National agricultural frontier" are unchanged with no change recorded. Red before 1.1.
  Mutant: `--file apps/api/app/modules/layers/layer_texts.py --find 'TRAILING_YEARS = re.compile(r"\s*\(?\s*(?:19|20)\d{2}(?:\s*[-–—/]\s*(?:19|20)\d{2})?\s*\)?\s*$")' --replace 'TRAILING_YEARS = re.compile(r"(?!x)x")'`
- [x] 4.3 **Fix tripwire** (same file): `{"name": "N", "alias": "A", "resolution": "30 x 30", "contentDate": None, "updateFrequency": "Anual", "publishDate": "2024"}` → `{"name": "N", "alias": "A", "updateFrequency": "Anual"}` in that key order, with three "removed" changes; the input dict is unchanged. `str(change)` is exactly `"CO 3 es contentDate: removed (was None)"` for the null one.
  Mutant: `--find 'OBSOLETE_ATTRIBUTES = ("resolution", "contentDate", "publishDate")' --replace 'OBSOLETE_ATTRIBUTES = ("resolution", "contentDate")'`
- [x] 4.4 **Fix tripwire** (same file): the alias "2023" stays "2023" with one warning containing "only years"; "GFW 2020 v2" becomes neither empty nor changed by the year strip, and gets a warning containing "still contains a year".
  Mutants: `--find 'if stripped and stripped != alias:' --replace 'if stripped != alias:'` and `--find 'still_has_year = ALIAS_YEAR.search(new_alias) is not None' --replace 'still_has_year = False'`
- [x] 4.5 **Fix tripwire** (`test_layer_texts.py`, `clean_root` on a `tmp_path` per-country root with CO and EC, built as in `test_coverage_periods.py`):
  - `--dry-run` writes nothing and logs the changes;
  - a real run rewrites only the changed files, in the `write_attributes` format;
  - a second run reports 0 changes;
  - a tombstone is skipped;
  - two CO layers naming the same `shared.json` give one change line per field.
  Mutants: `--find 'if changes and not dry_run:' --replace 'if changes:'` and `--find 'if key in seen:' --replace 'if False:'`
- [x] 4.6 **Fix tripwire** (same file): EC's `gfw.json` holding `[]` is an error naming EC, CO is still cleaned, and `main(["--root", ...])` returns 1.
  Mutant: `--find 'return 1 if report.errors else 0' --replace 'return 0'`
- [x] 4.7 Move `FakeLease`, `FakeDownload` and `FakeFile` from `test_azure_periods.py` (`:21-77`) to `azure_fakes.py`, and import them in `test_azure_periods.py`. Its assertions stay as they are, and it stays green (regression guard of task 2.1).
- [x] 4.8 **Fix tripwire** (`test_azure_layer_texts.py`, with a fake share holding `countries.json`, `CO/index.json` and `CO/metadata/attributes/{es,en}/gfw.json` with "Pérdida" in the name):
  - `run(dry_run=False)` uploads both files under a lease, released, with bytes equal to `_attributes_bytes` of the cleaned dicts (non-ASCII kept);
  - an already-clean file is not uploaded;
  - `run(dry_run=True)` uploads nothing.
  Mutants: `--file apps/api/app/modules/layers/azure_layer_texts.py --find 'if changed and not dry_run:' --replace 'if changed:'` and `--find 'ensure_ascii=False' --replace 'ensure_ascii=True'`
- [x] 4.9 **Fix tripwire** (same file): when the es file's ETag changes after the download (the fake's `on_download`), the es file is not uploaded, the line names `CO/metadata/attributes/es/gfw.json`, the en file is uploaded and `run` returns 1.
  Mutant: `--file apps/api/app/modules/layers/azure_periods.py --find 'if client.get_file_properties().etag != expected_etag:' --replace 'if False:'`
- [x] 4.10 **Fix tripwire** (same file): a file whose lease is refused gives a line containing `texts unlock CO/metadata/attributes/es/gfw.json`, and `run` returns 1.
  Mutant: `--file apps/api/app/modules/layers/azure_layer_texts.py --find 'texts unlock {path}' --replace 'texts unlock'`
- [x] 4.11 **Fix tripwire** (same file): a missing en file (the fake raises an error with `status_code = 404`) logs a "missing" warning, the es file is cleaned and `run` returns 0.
  Mutant: `--find 'return getattr(error, "status_code", None) == 404' --replace 'return False'`
- [x] 4.12 **Fix tripwire** (same file): `main(["break-stale-lease", "--account", "a", "--share", "s", "--path", p])` exits with `SystemExit` code 2 for `p` in `"CO/index.json"`, `"CO/metadata/attributes/es/../x.json"` and `"co/metadata/attributes/es/x.json"`, before any Azure import is needed (patch `ShareServiceClient` to fail if called).
  Mutant: `--find 'ATTRIBUTES_PATH = re.compile(r"^[A-Z]{2}/metadata/attributes/(en|es)/[^/]+$")' --replace 'ATTRIBUTES_PATH = re.compile(r".*")'`
- [x] 4.13 From `apps/api`: `uv run pytest tests/modules/layers`, then the full `uv run pytest` (regression, acceptance and numeric baseline green), `uv run ruff check .`, `uv run black --check .` and `uv run mypy app`.

## Must not

- Add any lookup, text or rule for Colombia's "Frontera agrícola nacional" (it is a manual `/admin` step).
- Run the share commands against any Azure environment, or run them from CI.
- Touch `index.json`, the rasters, the considerations or `docs/`.

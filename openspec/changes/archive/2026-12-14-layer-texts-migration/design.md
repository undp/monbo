## Context

Second of five changes (see `layer-texts-contract`). User decisions that apply here:

- 1: a migration strips the years from today's aliases in the repo's flat layout and on each
  country's share.
- 3(a): the script also deletes `resolution`, `contentDate` and `publishDate` from the repo and each
  share, listing what it deletes.
- 4: the script runs (`--dry-run` first) on each share before the deploy that brings the new web.
- 1 & 2 (changed): the script does **not** fix Colombia's "Frontera agrícola nacional". That fix
  is a manual `/admin` step (below).

What is stored today:

- **Repo.** `apps/api/app/maps/metadata/attributes/{es,en}/*.json` (12 files) have the aliases "GFW
  2020-2023", "TMF 2020-2023", "MAATE 2020-2022" (`ecuador.json`), "IDEAM 2020-2023", "MAATE
  2020-2023" (`ecuador2.json`) and "MOCUPP 2021-2022" (`costa_rica_mocupp.json`). All 12 hold
  `resolution`, `contentDate` and `publishDate`. Read this run.
- **Dev share.** Read-only, through the public `GET /maps?language=es|en&country=CO|EC|CR` of the
  dev API on 14 Dec. The same aliases with years for GFW, TMF, IDEAM, MAATE and MOCUPP. CO layer 3
  (`frontera_agricola`, not temporal):
  - es: alias "Frontera agrícola nacional" and `contentDate` "2026";
  - en: alias "26 National agricultural frontier" and `contentDate` "a to date to another".
- **Prod share.** Not read: the `az` login to UNDP's tenant expired (AADSTS70043). The script
  reports what it finds there in its dry run.

Code the commands rest on:

- `coverage_periods.py` is the flat/per-country CLI pattern. It uses the dataclasses
  `FieldChange`/`FillReport` (`:35-55`), `fill_root` over `LayersRoot.is_per_country()`,
  `read_registry()` and `country_store()` (`:128-160`), reads the raw index through
  `LayerStore._read_json` (`:121-125`) and skips tombstones with `is_tombstone` (`:110-112`).
- `azure_periods.py` is the share pattern:
  - `publish_index` takes a lease and checks the ETag (`:41-64`), raising `IndexChanged` or
    `IndexLeased` (`:21-26`), with the unlock hint "periods unlock {code}" (`:50-55`);
  - `_registered_codes` (`:67-75`) and `_download_index` (`:78-84`) read the share;
  - `main` imports the Azure SDK lazily (`:112-146`); it lives in the `azure` dependency group
    (`pyproject.toml:22`).
- `tests/modules/layers/test_azure_periods.py` has `FakeLease`, `FakeDownload`, `FakeFile` and
  `FakeShare` (`:21-92`) and asserts the hint "periods unlock CO" (`:157`, `:164`).
- `LayerStore`:
  - `attributes_path` (`store.py:190-191`) validates the language and file name
    (`_metadata_path`, `:207-214`);
  - `write_attributes` (`:429-432`) writes `json.dumps(..., indent=2, ensure_ascii=False) + "\n"`;
  - `SUPPORTED_LANGUAGES = ("en", "es")` (`:75`); `is_safe_filename` (`:123-125`) and
    `is_country_folder_name` (`:90-92`).
- `tools/layers-ops/layers-ops.sh`:
  - `periods` (`:184-224`) is the model for the new subcommand;
  - the dispatch accepts `seed|countries|periods` (`:232-235`);
  - with no arguments it prints the header with `sed -n '2,22p'` (`:228`).

## Goals / Non-Goals

**Goals:** after one run per root, no alias has years, no attributes file has the three obsolete
keys, and every change is listed.

**Non-Goals:**

- Correcting any layer's content (the frontier is manual).
- Touching `index.json`.
- Running anything against Azure from CI or from this change: the shares are run by an operator,
  after review.

## Decisions

### 1. One pure cleaner, two drivers

`app/modules/layers/layer_texts.py` holds:

- `OBSOLETE_ATTRIBUTES = ("resolution", "contentDate", "publishDate")` (exactly);
- `TRAILING_YEARS = re.compile(r"\s*\(?\s*(?:19|20)\d{2}(?:\s*[-–—/]\s*(?:19|20)\d{2})?\s*\)?\s*$")`
  (exactly);
- `@dataclass(frozen=True) class TextChange(country, layer_id, language, field, old, new: str | None)`.
  Its `__str__` is `f"{country or '-'} {layer_id} {language} {field}: {old!r} -> {new!r}"`, or
  `f"... {field}: removed (was {old!r})"` when `new is None`;
- `clean_attributes(attributes: dict, country, layer_id, language) -> tuple[dict, list[TextChange], list[str]]`.
  It returns a new dict and never mutates its input. The alias part reads exactly:

  ```python
  stripped = TRAILING_YEARS.sub("", alias).strip()
  if stripped and stripped != alias:
      ...  # record the change, new_alias = stripped
  elif not stripped:
      ...  # warning: "<label>: alias '<alias>' is only years; left untouched, fix it in /admin"
  still_has_year = ALIAS_YEAR.search(new_alias) is not None
  ```

  `still_has_year` warns "<label>: alias '<alias>' still contains a year; fix it in /admin".
  `ALIAS_YEAR` comes from `categories.py` (`layer-texts-contract`). A non-string alias is left
  alone with a warning. Each obsolete key present, even as `null`, is removed with a change;
- `clean_root(root: Path, dry_run: bool, log=print) -> CleanReport` (changes, warnings, errors),
  shaped like `fill_root`. It reads the raw index, skips tombstones and entries whose
  `attributes_filename` isn't a string, and goes through `SUPPORTED_LANGUAGES`:
  - it builds `key = (str(store.root), filename, language)` and handles a key only once (`if key in
    seen:` → `continue`);
  - it takes `store.attributes_path(...)`: `None` is an error, a missing file a warning;
  - it reads with `LayerStore._read_json`: anything but a dict is an error naming the country and
    file;
  - it writes with `store.write_attributes` only under `if changes and not dry_run:` (exactly).
- `main(argv)` takes `--root` and `--dry-run`, prints the errors to stderr, then "would change N
  field(s)" or "changed N field(s)", and ends with `return 1 if report.errors else 0` (exactly).

`app/modules/layers/azure_layer_texts.py` (CLI only; Azure SDK imported in `main`):

- `ATTRIBUTES_PATH = re.compile(r"^[A-Z]{2}/metadata/attributes/(en|es)/[^/]+$")` (exactly). It
  validates `break-stale-lease --path`, together with `is_safe_filename` of the last part.
- `share_attributes_path(code, language, filename)` builds `f"{code}/metadata/attributes/{language}/{filename}"`.
  It raises `ValueError` unless `is_country_folder_name(code)`, `language in SUPPORTED_LANGUAGES`
  and `is_safe_filename(filename)`.
- `_is_not_found(error)` is exactly `return getattr(error, "status_code", None) == 404`. It is
  duck-typed, like `_is_lease_conflict`.
- `_attributes_bytes(attributes)` returns `(json.dumps(attributes, indent=2, ensure_ascii=False) + "\n").encode("utf-8")`,
  the format of `write_attributes`.
- `run(share, dry_run, log=print) -> int`. For each code of `_registered_codes`:
  - it reads the index with `_download_index`; a failure is logged and counted, and the run goes
    on;
  - the same `seen` dedupe as the flat driver;
  - for each path it reads the ETag and downloads the file; a 404 is a "Warning: … missing"
    line, and any other error is logged and counted;
  - it cleans and logs the changes and warnings, then publishes under `if changed and not dry_run:`
    (exactly) with `publish_file(share, path, etag, _attributes_bytes(cleaned), f"tools/layers-ops/layers-ops.sh <env> texts unlock {path}")`;
    `IndexChanged`/`IndexLeased` are logged and counted.

  It returns 1 when anything was counted, else 0.
- `main` takes `run|break-stale-lease`, `--account`, `--share`, `--dry-run` and `--path`, and reads
  `AZURE_STORAGE_KEY`. Errors are reported as "Layer texts update failed: …". It refuses a
  `break-stale-lease` without a `--path` that matches `ATTRIBUTES_PATH` and whose last part
  passes `is_safe_filename` with `parser.error`, before importing the SDK, as
  `azure_periods.main` does (`:120-123`).

**Rejected:**

- One module that also does the frontier fix. The user moved it to `/admin`.
- Rewriting `index.json`: aliases live in the attributes files.
- Removing the keys only from the repo. Decision 3(a) covers the shares too.

### 2. A generic lease-and-ETag upload

In `azure_periods.py`, add
`publish_file(share, path: str, expected_etag: str, data: bytes, unlock_command: str) -> None`. It
takes the body of `publish_index` (`:45-64`), with `client = share.get_file_client(path)` and the
check `if client.get_file_properties().etag != expected_etag:` (exactly), and raises:

- `IndexLeased(f"{path} is still leased, probably by an earlier command that was interrupted. If nothing else is writing it, run {unlock_command} and try again")`;
- `IndexChanged(f"{path} changed on the share; run the command again")`.

`publish_index` keeps its signature and its country-code check, and calls `publish_file` with the
hint `f"tools/layers-ops/layers-ops.sh <env> periods unlock {code}"`. Its messages stay
byte-identical, so `test_azure_periods.py` doesn't change. **Rejected:** a copy of the 20 lines in
the new module (two lease implementations to keep in step).

### 3. `layers-ops.sh texts`

A `texts()` function next to `periods()`:

- `texts [--dry-run]` → `azure_layer_texts run`;
- `texts unlock <path>` → asks to type `unlock`, then `break-stale-lease --path <path>`.

The dispatch accepts `texts`, and the usage header lists both lines. The `sed -n '2,NNp'` range
grows to print the whole header. `tools/layers-ops/README.md` gets the two lines and a paragraph
(what it changes, run `--dry-run` first, before the deploy of the release that brings it).

### 4. The repo run is part of this change

Run `uv run python -m app.modules.layers.layer_texts --root app/maps` from `apps/api`. The 12
attributes files are its output. A test (task 4.1) pins that every Git-tracked attributes file is
clean, so a later hand edit that re-adds years fails CI.

### 5. File count

21 files: 9 source, test and ops files, plus the 12 attributes files. Those are not hand-written:
the command produces them and test 4.1 checks them. Splitting them into another change would leave
this one without its main fix tripwire.

## Data shape / API contract

N/A for the API: no route or model changes here. The data shape of an attributes file after the
run is `{name, alias, coverage?, source?, updateFrequency?}`, plus any key the command doesn't know
(kept).

## Before and after merging (manual steps, for the shipper)

The new web composes "<alias> <years>". Run the script **before** the deploy that brings the new
web, so the old web shows the bare acronym for a few minutes instead of "GFW 2020-2023 2021–2023":

1. **Dev, just before merging the batch's PR into `dev`** (the merge deploys dev):
   `tools/layers-ops/layers-ops.sh dev texts --dry-run`. Review each line per country. Expected:
   - every alias loses its years;
   - CO layer 3 loses `contentDate` "2026" and "a to date to another";
   - every file loses `resolution`, `contentDate` and `publishDate`;
   - warnings: none expected for the Git-seeded layers.

   Then run `tools/layers-ops/layers-ops.sh dev texts`. If it reports a changed or leased file,
   run it again; for a stale lease, `texts unlock <path>`.
2. **Prod, before the release PR to `main`** (DEPLOY_PROD deploys on merge): the same two commands
   with `prod`, after `az login` to UNDP's tenant (the login lasts 24 h).
3. **Colombia's "Frontera agrícola nacional" (CO layer 3), manual in `/admin`**, on dev and on
   prod (if prod has it), once the new web is deployed. A CO admin opens the layer's editor and:
   - fixes the Spanish and English texts: name, alias (acronym), coverage, source and update
     frequency. The English ones on dev are test data ("26 National agricultural frontier", "a
     source");
   - leaves the period empty unless the source publishes one. The old "2026" was the
     `contentDate` that step 1 or 2 already deleted. Fills the dataset version and release date if
     the source gives them.

   **Suggestion only, for the admin to confirm before saving. The source is unconfirmed: today's
   text names IDEAM, probably copied from the form's example.**

   | Field | es | en |
   |---|---|---|
   | Nombre / Name | Frontera agrícola nacional | National agricultural frontier |
   | Sigla / Alias | UPRA (to confirm) | UPRA (to confirm) |
   | Cobertura / Coverage | Colombia | Colombia |
   | Fuente / Source | Unidad de Planificación Rural Agropecuaria (UPRA), Ministerio de Agricultura y Desarrollo Rural de Colombia (to confirm) | Rural Agricultural Planning Unit (UPRA), Ministry of Agriculture and Rural Development of Colombia (to confirm) |
   | Frecuencia / Update frequency | Anual (to confirm) | Annual (to confirm) |

Rollback: the share snapshots (`docs/suggested_deployment.md`), or retype the aliases in `/admin`.
The deleted free texts are not needed by the new web.

## Hazards (Step 2b)

| File | Failure mode | Evidence |
|---|---|---|
| `apps/api/app/modules/layers/layer_texts.py` | Writing defaults back: read the raw index, never `read_index` | `coverage_periods.py:121-133`; #230 |
| `apps/api/app/modules/layers/azure_layer_texts.py` | A path built from share data could walk out of the country folder: validate code, language and file name | `store.py:207-214`; CLAUDE.md Security (path traversal) |
| `apps/api/app/modules/layers/azure_periods.py` | The refactor must keep `publish_index`'s messages and lease release in `finally` | `:41-64`; `test_azure_periods.py:148-176` |
| `apps/api/tests/modules/layers/test_azure_periods.py` | Moving the fakes must not change its assertions | `:21-92` |
| `tools/layers-ops/layers-ops.sh` | bash 3.2 with `set -u` needs `${@+"$@"}`; the usage `sed` range must cover the new header lines; never run from CI | `:226-249`; README "Never run these from CI" |
| `apps/api/app/maps/metadata/attributes/{es,en}/*.json` | Seeds every new share (`seed.py`, `migrate_countries.py:46-47`); must stay valid for `LayerAttributes` and keep names and sources unchanged | `migrate_countries.py:44-48` |

## Risks / Trade-offs

- [Prod holds a layer the dev read didn't show (another country, an admin-created alias like
  "X 2024")] → the dry run lists it before anything is written.
- [An admin saves a layer while the command runs] → the ETag check skips that file. Running the
  command again finishes the job.
- [The free texts deleted from the shares can't be recovered without a snapshot] → user decision
  3(a). The snapshot rollback is documented.

## Signal tracing

The command's output lines ("CO 0 es alias: … -> …", "Warning: …", "not uploaded") are a signal
for the operator:

- **Emitter:** `layer_texts` / `azure_layer_texts`, through `layers-ops.sh texts`.
- **Consumer:** the operator running the release. They review the dry run, run it for real, and
  rerun or unlock on a failure line.
- **State change:** the exit code is non-zero when a file failed, and `layers-ops.sh` dies with
  "run it again".
- **External record:** N/A. The output is only in the operator's terminal, as with `periods`.

## Context

EUDR-1 (#210) added `period_start` / `period_end` to every index entry and EUDR-2 (#217) made the report
label every layer with them. Only GFW and TMF have a period, and only in the Git-tracked flat index
(`apps/api/app/maps/index.json`, ids 0 and 1: `2021-01-01` → `2023-12-31`). The national layers (ids
2–5) are `null`, and on the dev and prod shares (per-country layout, `<CC>/index.json`) every layer is
`null` until an admin types the GFW/TMF period in `/admin` (#192 "Cambios manuales en los shares",
#226 "Después de mergear").

Decisions taken by the user at Gate 1 (2026-12-03):

1. Fill only `null` / missing fields, never overwrite a period already set; GFW and TMF are an
   exception whose period starts on 1 January of the year after the baseline.
2. Layers without years (non-temporal categories) are not touched.
3. Apply the command to the repo's `index.json` in this PR.
4. No dataset versions.
5. Gate `local`.

Code facts the design rests on:

- `stored_year` (`apps/api/app/modules/layers/categories.py:222`) parses a stored year (`None` for
  missing / null / `""`, `ValueError` when invalid); `years_problem` (`:207`) checks both years go
  together and are ordered; `stored_date` (`:236`) parses a stored ISO date; `period_problem`
  (`:250`) rejects a start after the end.
- `LayersRoot` (`apps/api/app/modules/layers/store.py:555`) tells the flat layout from the per-country
  one (`is_per_country`, `:574`), reads the registry (`read_registry`, `:592`) and gives each country's
  `LayerStore` (`country_store`, `:638`). `LayerStore.write_index` (`:310`) writes atomically and
  `read_index` (`:175`) re-reads the file when its mtime or size changes, so the running API picks up
  an index uploaded to the share without a restart. `read_index` applies defaults (`_with_defaults`,
  `:95`), so the command must read the raw JSON to avoid writing defaults back.
- GFW and TMF keep loss after the baseline only: `raw.gt(baseline)` in
  `tools/update-gfw-tmf/run.py:25` and `:36`.
- The per-country migration copies entries verbatim, so `attributes_filename` stays `gfw.json` /
  `tmf.json` on the shares (`apps/api/app/modules/layers/migrate_countries.py`, `migrated = {...}`);
  admin-created layers get `layer-<id>.json` (`apps/api/app/modules/admin/layers.py:262-285`) and the
  admin never renames it.
- The registry upload already uses lease + ETag (`apps/api/app/modules/admin/azure_registry.py:38`
  `snapshot`, `:75` `publish`), with the Azure SDK imported only inside `main` (`azure` dependency
  group, `apps/api/pyproject.toml:22`).
- `tools/layers-ops/layers-ops.sh` dispatches `seed | countries`, loads the platform outputs and the
  storage key, and runs the API's CLIs with `uv run --group azure --directory apps/api`.

## Goals / Non-Goals

**Goals:**

- One rule, implemented once, applied to a local root (tests, the repo index) and to a share.
- Idempotent, fill-only, with a dry run that prints the per-country, per-layer diff.
- Safe against a concurrent admin edit on the share.

**Non-Goals:** see `proposal.md` (no dataset versions, no contract or web change, not in CI/deploy, no
real national dates, no fixture regeneration).

## Decisions

### D1. The rule lives in a pure function

`app/modules/layers/coverage_periods.py` exposes:

- `POST_BASELINE_DATASETS = frozenset({"gfw.json", "tmf.json"})` — layers whose raster keeps only loss
  after the baseline year (comment cites `tools/update-gfw-tmf/run.py`).
- `@dataclass(frozen=True) class FieldChange(country: str | None, layer_id: Any, field: str,
  old: Any, new: str)` and a `warnings` list of strings.
- `fill_periods(entries: list[dict], country: str | None) -> tuple[list[dict], list[FieldChange],
  list[str]]` — returns new entry dicts (never mutates its input), the changes and the warnings.
  Per entry:
  1. `baseline = stored_year(entry.get("baseline"))`, same for `compared_against`; `ValueError` or a
     `years_problem` → warning, entry unchanged. Either year `None` → entry unchanged, no warning
     (non-temporal).
  2. `current_start = stored_date(entry.get("period_start"))`, same for the end; `ValueError` →
     warning, entry unchanged (a broken hand edit is the admin's to fix, never overwritten).
  3. `start_year = baseline + 1 if entry.get("attributes_filename") in POST_BASELINE_DATASETS else baseline`.
  4. `start = current_start if current_start is not None else date(start_year, 1, 1)` and
     `end = current_end if current_end is not None else date(compared_against, 12, 31)`.
  5. `period_problem(start, end)` → warning, entry unchanged.
  6. For each field that was `None`, set it to `date.isoformat()` and record a `FieldChange` (old
     value as stored: `None` or missing shown as `null`).
- `fill_root(root: Path, dry_run: bool, log=print) -> FillReport` — for the flat layout, the single
  `index.json`; for the per-country layout, every registered country's index. It reads the **raw**
  JSON (not `read_index`, which adds defaults), calls `fill_periods`, logs each change
  (`CO 3 period_start: null -> 2020-01-01`) and each warning, and writes with
  `LayerStore.write_index` only when the country has changes and `not dry_run`. An unreadable index is
  an error for that country (reported, others continue, non-zero exit).
- `main(argv)` — `--root` (required), `--dry-run`; exit 0 when no country failed.

Alternative rejected: deriving the period at read time in `GET /maps`. The user asked for a command
run once per release, and a derived value would be indistinguishable from a curated one in the
index and the admin.

### D2. GFW/TMF identified by `attributes_filename`

`attributes_filename` is stable across raster uploads (unlike `raster_filename`, which carries
`-v<n>`) and is never renamed by the admin. Rejected: matching the alias text (language-dependent,
editable) or ids (renumbered per country). A country admin who creates their own GFW copy through the
admin gets the plain rule; they can set the period by hand and the command won't overwrite it.

### D3. Share flow in its own CLI module, with lease + ETag per country index

`app/modules/layers/azure_periods.py` (CLI-only, SDK imported in `main`), modelled on
`azure_registry.py`:

- `run(share, dry_run, log=print) -> int`: downloads `countries.json`, then each registered country's
  `<CC>/index.json` and its ETag; applies `fill_periods`; logs the changes; when not `dry_run` and the
  country changed, calls `publish_index(share, code, expected_etag, data)`.
- `publish_index`: acquires a lease on `<CC>/index.json` (a lease conflict → `IndexLeased` with the
  `periods unlock CC` hint), re-reads the ETag, raises `IndexChanged` when it differs, uploads with the
  lease, and releases in `finally`. The upload bytes are `json.dumps(entries, indent=2,
  ensure_ascii=False) + "\n"`, the same format as `LayerStore.write_index`.
- One country's `IndexChanged` / `IndexLeased` is reported and the loop continues with the next
  country; `run` returns 1 when any country failed, so a re-run (idempotent) finishes the job.
- `main`: `run [--dry-run] | break-stale-lease --country CC`, `--account`, `--share`,
  `AZURE_STORAGE_KEY` from the environment (like `azure_registry.main`).

Rejected: download to a temp dir and reuse `fill_root` + `az storage file upload` (no ETag
condition on `az` uploads, so an admin edit in between would be silently overwritten). Rejected: no
lease (a check-then-upload window would still lose a concurrent admin save).

### D4. `layers-ops.sh periods`

New subcommand `periods [--dry-run]` and `periods unlock CC` (confirmation typed, as in
`countries unlock`). It runs `uv run --quiet --group azure --directory apps/api python -m
app.modules.layers.azure_periods ...` with `AZURE_STORAGE_KEY`. It needs no LFS rasters and prints no
secret. Usage header, `case` dispatch and README updated.

### D5. Repo index edited to the command's fixed point

`apps/api/app/maps/index.json` keeps its hand formatting (inline `available_countries_codes`), so the
coder fills ids 2–5 by hand with the values `fill_periods` derives and a test asserts the repo index is
a fixed point of `fill_periods` (no changes). Running `fill_root` on it would reformat the whole file.

## Signal tracing

The command's printed diff and its exit code are signals for the operator:

- **Emitter**: `fill_root` / `azure_periods.run` (stdout lines, warnings, exit code).
- **Consumer**: the operator running the release; a non-zero exit means re-run (idempotent) or
  `periods unlock`.
- **State change**: the `<CC>/index.json` on the share (and the API's index cache, by mtime/size).
- **External record**: N/A — the command writes no log on the share; the release checklist in
  `docs/` (documenter) tells the operator to keep the dry-run output with the release notes.

## Hazards (Step 2b)

| File | Failure mode | Evidence |
|---|---|---|
| `apps/api/app/maps/index.json` | Reformatting the whole file, or writing `_with_defaults` keys (`enabled`, `version`, `category_id`) into it | `store.py:95`, `:310`; file uses inline arrays |
| `apps/api/app/maps/index.json` | National labels change from "no informado" to a year range while #192 Q2 is open | #192 Q2; `docs/maps.md` coverage-period table |
| `app/modules/layers/coverage_periods.py` (new) | Overwriting an admin-set period, or a GFW/TMF start of 2020 (the defect #192 fixed) | #192 "Períodos mal rotulados"; `run.py:25,36` |
| `app/modules/layers/azure_periods.py` (new) | Clobbering a concurrent admin save; a stale infinite lease blocking the API's writes to that index | `azure_registry.py:75`; `countries unlock` precedent |
| `tools/layers-ops/layers-ops.sh` | An `az`/SDK failure read as "nothing to do"; running from CI | `layers-ops.sh` `share_is_empty` comment; README "Never run these from CI" |
| `tools/layers-ops/README.md` | none known | — |
| `apps/api/tests/modules/layers/test_store.py` | The Git-tracked coverage test pins national layers as `null` and must change with the index | `test_store.py:80-101` |

## Risks / Trade-offs

- [National periods are an approximation] → admins can set the real dates in `/admin`; the command
  never overwrites them on later releases.
- [Lease on a country index blocks an admin save for the upload's duration] → the lease lives for one
  read + one upload; the admin sees a save error and retries. A run killed mid-upload leaves the
  lease: `periods unlock CC`.
- [A partial run (one country aborted)] → non-zero exit, idempotent re-run.

## Migration Plan

Release (dev on merge of the integration PR, prod at release): `layers-ops.sh <env> periods --dry-run`,
check the diff, then `layers-ops.sh <env> periods`. It replaces the period part of the GFW/TMF manual
`/admin` step in #226; the dataset versions stay manual. Rollback: set the fields back in `/admin`, or
restore a share snapshot.

## API contract / data shape / cross-stack wiring

N/A — no route, model, OpenAPI or web change: the index fields already exist (`layer-storage`).

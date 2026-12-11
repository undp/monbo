## Context

The Excel reader recognizes a fixed list of headers per column, in Spanish and English:
`headerKeywordsMappings` (`apps/web/src/utils/templateHeaders.ts:3-30`), typed
`Record<string, string[]>`, with the comment `// attribute: [es-header, en-header]`. The
coordinates column is `farmCoordinates: ["coordenadas finca", "land coordinates"]` (`:20`).

That list is mirrored in three places, kept equal by tests:

- `READER_HEADER_NAMES` in `apps/api/app/modules/admin/fields.py:59-84`
  (`dict[str, tuple[str, str]]`), used by `_check_label_free` (`:265-273`) to refuse a
  label equal to any of a column's names, unless the column belongs to the edited field.
- The fixture `apps/web/src/test/fixtures/readerHeaderNames.json` (`:42-45` for
  `farmCoordinates`), compared against the web list in `templateHeaders.test.ts:76-78`
  and against the API list in `apps/api/tests/modules/admin/test_fields.py:701-705`.
- `HEADER_KEYWORDS` in `apps/api/tests/regression/pipeline.py:57-81`, a copy that the
  regression suite uses to read `regression_farms.xlsx` (`:83-95`). No test enforces it.

How the names are consumed:

- `headerMatcher` claims every name of every column (`templateHeaders.ts:53-55`), so any
  extra entry in a column's array is recognized.
- `excel.ts:651` names a missing mandatory column with `headerKeywordsMappings[header][0]`
  (es) or `[1]` (en).
- `geoAttributeAcceptedNames` spreads every name of a geo attribute's column
  (`geoAttributes.ts:132-141`); `farmCoordinates` is not a geo attribute key.

The template's header text is not taken from that list: it comes from i18n,
`t("common:uploadTemplate:columns:<column>")` (`uploadTemplate.ts:48`), whose Spanish value
is `"farmCoordinates": "Coordenadas finca"` (`src/locales/es/common.json:350`).
`uploadTemplate.test.ts:86-100` checks rows 1 to 3 of the generated default templates
against the fixtures in `src/test/fixtures/upload-templates/`.

`apps/web/scripts/generate-upload-examples.py` loads the main template fixture
(`:205-208`) and writes the option 3 template (without the coordinate columns) and the
examples from it, deterministically (header comment, `:25-30`).

## Goals / Non-Goals

**Goals:**

- The Spanish template says "Coordenadas parcela".
- Every file with the header "Coordenadas finca" keeps uploading as today.
- A custom field still can't be labelled with either name.

**Non-Goals:**

- The English header ("Land coordinates") and any other column.
- Renaming the example files (`rename-spanish-example-files`) and the UI texts
  (`parcela-in-spanish-ui-text`).
- The internal column key `farmCoordinates` and any code identifier.

## Decisions

### 1. Legacy names are extra entries after `[es, en]`

`farmCoordinates: ["coordenadas parcela", "land coordinates", "coordenadas finca"]`. The
first two positions keep their meaning (today's Spanish and English header); any further
entry is a legacy name the reader still recognizes. The API's type becomes
`dict[str, tuple[str, ...]]` and the mapping comment says so in both places.

- Every consumer already iterates all names (`headerMatcher`, `_check_label_free`,
  `geoAttributeAcceptedNames`), and the error message keeps using `[0]`/`[1]`, so legacy
  recognition and reservation come for free, with no new code path.
- The fixture stays a plain copy of the list, so the existing equality tests in both apps
  keep guarding the mirror.

**Rejected:** a separate `LEGACY_HEADER_NAMES` map in each app. It adds a second list to
mirror, a second fixture or test, and a second loop in `headerMatcher` and
`_check_label_free`, all to express what one more array entry already expresses.

### 2. The new name goes first

`"coordenadas parcela"` takes position 0 so the error for a missing column
(`excel.ts:651`) names the column as the template now prints it.

### 3. The regression copy mirrors the list, and its Excel is not regenerated

`HEADER_KEYWORDS["farmCoordinates"]` becomes
`("coordenadas parcela", "land coordinates", "coordenadas finca")`. Its reader already
matches any name in the tuple (`pipeline.py:94`). `test_regression.py:62-67`
(`test_excel_is_still_a_valid_upload_file`) requires rows 1 and 2 of
`regression_farms.xlsx` to equal the Spanish template's, so its "Plantilla" sheet's `J2`
becomes "Coordenadas parcela" too (found as a second `PLAN CONFLICT`). The results don't
depend on the header's text, and nothing is regenerated. **Rejected:** relaxing that test to
accept the legacy name. It would let the regression Excel drift from the template
unnoticed; the legacy name stays covered by the web reader's tests and the admin test.

### 4. The two fixtures are edited cell by cell; the generator is not run

Only one cell changes in each of two files: row 2's coordinates header of
`src/test/fixtures/upload-templates/m1-upload-file-template-es.xlsx` (`J2`) and of the
Spanish option 1 example `src/test/fixtures/upload-examples/es/ejemplo-fincas-con-coordenadas.xlsx`
(`I2`: that example predates the "Fecha fin producción" column). The coder edits them with
openpyxl from `apps/api`'s environment. The option 3 template and example have no
coordinate columns and stay.

The generator (`apps/web/scripts/generate-upload-examples.py`) is **not run**: on `dev` it
still places the coordinates at columns G to I (`FIRST_COORDINATE_COLUMN = 7`, `:60-62`),
while the template has them at H to J, so a run rewrites `en/` and geo-template fixtures
that this batch must not touch (found by the coder as a `PLAN CONFLICT`). **Rejected:**
fixing the generator here, since it would regenerate every example and template fixture,
English included, in a vocabulary change. It is reported as a separate follow-up.

## Data shape / API contract / cross-stack wiring

- Data shape: `READER_HEADER_NAMES` values go from `tuple[str, str]` to `tuple[str, ...]`.
  It's internal; no model or route exposes it.
- API contract: N/A. No route, request or response changes; the refusal
  `label_fixed_header` already names the clashing `name`.
- Cross-stack wiring: the fixture `readerHeaderNames.json` is the existing bridge, checked
  by both apps' tests.

## Hazards (Step 2b)

| File | Failure mode | Evidence |
|---|---|---|
| `apps/web/src/utils/templateHeaders.ts` | Changing position 0/1 semantics breaks the missing-column message (`excel.ts:651`) | `excel.ts:651`; added in #256 (`bdb7ded8`) |
| `apps/api/app/modules/admin/fields.py` | Mirror drift with the web list fails `test_the_list_equals_the_web_readers` | `test_fields.py:701-705`; reserved names grew in #262 and #274 |
| `apps/web/src/test/fixtures/readerHeaderNames.json` | Must equal both lists exactly, order included | `templateHeaders.test.ts:77`, `test_fields.py:705` |
| `apps/api/tests/regression/pipeline.py` | Dropping the legacy name would stop reading `regression_farms.xlsx`'s coordinates and break the pinned results | `pipeline.py:71`, `:94` |
| `src/locales/es/common.json` | Template text and fixture must change together or `uploadTemplate.test.ts` fails | `uploadTemplate.test.ts:86-100` |
| `src/test/fixtures/upload-templates/m1-upload-file-template-es.xlsx` | Hand-maintained source for the generator; editing anything but the one cell changes what the template test compares | `uploadTemplate.test.ts:86-100` |
| `src/test/fixtures/upload-examples/es/ejemplo-fincas-con-coordenadas.xlsx` | Normally generated, but the generator is stale on `dev` (`:60-62`): running it rewrites unrelated fixtures | `PLAN CONFLICT` of this change's first coder run |
| A country's `fields.json` on the share | A custom field already labelled "Coordenadas parcela" would now be read as the coordinates column, because fixed names claim first (`templateHeaders.ts:52-55`) | Manual check before release (see Risks) |

## Risks / Trade-offs

- [A country already has a custom field labelled "Coordenadas parcela"] → before the
  release, check every country's `fields.json` on dev and prod for that label (a manual
  step in the PR). The admin refuses it only on save, and a stored file isn't revalidated.
- [The fixture's binary changes more than one cell after an openpyxl round trip] → the
  comparison test reads rows 1 to 3 only, and the generator already round-trips the same
  file with openpyxl, so the bytes may change harmlessly; the coder checks rows 1 to 3 in
  both fixtures after the edit.

## Signal tracing

N/A: the change introduces no signal between stages.

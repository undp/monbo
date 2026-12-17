## Context

- `_normalized` is `label.strip().casefold()` and `_check_label_free` compares a label only with the other fields' labels (`apps/api/app/modules/admin/fields.py:86-100`). It runs on create and on label edits.
- The reader's fixed headers are `headerKeywordsMappings` in `apps/web/src/utils/templateHeaders.ts`: for each of the 19 template columns plus the legacy `country`, its es and en name, lowercased; the reader normalizes with `toLowerCase().trim().replace(/\s+/g, " ")` (`normalizeHeader`, same file).
- The parity pattern already used for the default configuration: the web fixture `apps/web/src/test/fixtures/defaultUploadFields.json` is checked by an API test and a web test.

## Decisions

1. **One normalization.** `_normalized(label) = " ".join(label.split()).lower()`, the reader's rule, used for both checks. `lower()` rather than `casefold()`, to match JavaScript's `toLowerCase()`.
2. **Fixed headers in the API.** A constant `READER_HEADER_NAMES: dict[str, tuple[str, str]]` (column → es, en) in `apps/api/app/modules/admin/fields.py`, and a column → field id map from the template columns (`producerName` → `producer`, `productionQuantity`/`productionQuantityUnit` → `production`, the coordinate columns → `coordinates`, the six document columns → `documents`, `country` → `country`, the rest by the same name). `_check_label_free` first rejects a label equal to a fixed header whose field isn't the one being saved ("The label is a fixed template header of field '<id>'"), then the existing check against other labels.
3. **Parity fixture.** `apps/web/src/test/fixtures/readerHeaderNames.json` holds `{column: [es, en]}`. The web test checks `headerKeywordsMappings` equals it; the API test checks `READER_HEADER_NAMES` equals it, skipped when `apps/web` is missing (as `tests/regression/test_regression.py` does).

## API contract

Same routes, same status codes: one more 400 reason on `POST /admin/fields` and `PUT /admin/fields/{key}`. No model change.

## Data shape / Cross-stack wiring

N/A beyond the fixture.

## Signal tracing

N/A.

## Hazards (Step 2b)

- `apps/api/app/modules/admin/fields.py`: the restore of a default label (`label: null`) also goes through `_check_label_free`; a builtin's own fixed header must stay allowed or `region` couldn't get its default back.
- Existing tests that create a field labelled like a fixed header (e.g. "Región") change meaning: they now get the fixed-header 400, still naming `region`.
- The web admin shows the API's detail verbatim (`FieldFormDialog.test.tsx:104-113`): no web change needed.

## Risks / Trade-offs

- [A country already has a conflicting label in its file] → not rejected retroactively; the admin sees the 400 only when editing that label.

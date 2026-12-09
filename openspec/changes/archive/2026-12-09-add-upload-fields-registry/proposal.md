## Why

A farm's upload fields, which of them are mandatory, and their order are fixed in the
web and identical for every country (`apps/web/src/utils/excel.ts:620`
`TEMPLATE_COLUMNS`, `:757` `EXCEL_MANDATORY_HEADERS`), and the API has no notion of
them. A country that needs another field cannot use Monbo without a code change. This
change is the base of the orchestration undp/monbo#236 (unit CAMPOS-1, undp/monbo#237):
it defines a per-country field configuration and publishes it, without changing any
visible behaviour yet.

## What Changes

- A per-country file `<CC>/fields.json`, next to `categories.json`, holds an ordered list
  of the country's upload fields. The order is the order of the template, the report and
  the exports (decision D5 of #236).
- Three kinds of field (decision D14 of #236, which replaces D2, D3, D6 and D10):
  - **core**: the fields the app needs and shows today. They are `id`, `producer`,
    `productionDate`, `productionDateEnd`, `production` (quantity and unit),
    `coordinates` (format, geometry type and coordinates), `area` and `cropType`. They
    are fixed in code: always enabled, always in the report, with today's required flag
    and labels. The file can only set their position.
  - **builtin**: the configurable fields that exist today, `region`, `association` and
    `documents` (the three name/link pairs). They carry `enabled`, `required` and
    `in_report`. `region` and `association` also take an optional `label` es/en.
  - **custom**: created by an admin, with:
    - `key` (`^[a-z][a-z0-9_]{0,9}$`);
    - `type` (`text`, `number`, `date` or `link`);
    - a required `label` es/en and an optional `example` es/en;
    - the same three flags.
- There is no "visible in tables" flag: the tables stay as they are today, and the
  previous visible-columns decision (D6) is gone.
- A **default configuration in code** reproduces today's template: the order of
  `TEMPLATE_COLUMNS`, today's mandatory fields, and everything in the report. It is used
  when a country has no `fields.json`, in the flat layout, and for an unknown or disabled
  country.
- **All-or-nothing validation.** Any problem with the file makes the country use the
  default configuration:
  - the file is not JSON or not a list;
  - an entry is invalid;
  - an id is repeated;
  - there are more than 10 custom fields.

  The problem is logged and kept readable for the admin (CAMPOS-3). An I/O error also
  falls back to the default, is not cached, and is retried on the next read.
- `LayerStore.read_fields()` reads the file with the same cache (mtime and size) and lock
  as `read_categories`. Writing is CAMPOS-3's job.
- A new public route, `GET /fields?country=CC`, returns the full effective list in order,
  each field with its kind, labels and flags. It never answers 500.
- `openapi.json` and `schema.d.ts` are regenerated in the same commit.
- `apps/web/src/test/fixtures/defaultUploadFields.json` is the default configuration as
  the route returns it. An API test keeps it equal to the code, and the next change
  checks it against the web's constants.

## Non-goals

- Writing `fields.json`, and the admin page: CAMPOS-3.
- Validating farms against the configuration (`attributes`, and optional region,
  association and documents): CAMPOS-2. Producer, crop type and production stay
  mandatory in the contract.
- Using the configuration in the template, the readers, the report or the exports
  (CAMPOS-4, CAMPOS-5, CAMPOS-7, CAMPOS-8). Configurable table columns are dropped
  (CAMPOS-6).
- Loading the configuration in the web: the next change of this batch,
  `load-upload-fields-in-web`.
- Closed-list fields, per-field regexes or ranges, and renaming a `key` or changing a
  type (D4, D11).

## Capabilities

### New Capabilities

- `upload-fields`: the per-country upload field configuration (`<CC>/fields.json`), its
  default, its validation and the public `GET /fields`.

### Modified Capabilities

- None. `layer-storage` gains a reader, but its requirements don't change.

## Impact

- API:
  - new `app/models/fields.py`;
  - new `app/modules/layers/fields.py`;
  - a new reader in `app/modules/layers/store.py`;
  - a new route in `app/modules/maps/fields.py`, mounted in
    `app/modules/maps/__init__.py`;
  - tests under `tests/modules/layers/`.
- Contract: additive. There is a new route and new schemas in `openapi.json` and
  `apps/web/src/api/schema.d.ts`, and no existing shape changes.
- Data: `fields.json` is configuration. It holds no farm data, and no field value ever
  reaches the usage events.
- No new environment variable on the API.

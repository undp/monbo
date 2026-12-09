## Context

`add-upload-fields-registry` (the previous change of this batch) adds `GET /fields` and
regenerates `apps/web/src/api/schema.d.ts` with `CoreUploadField`, `BuiltinUploadField`
and `CustomUploadField` (core: `id`, `producer`, `productionDate`, `productionDateEnd`,
`production`, `coordinates`, `area`, `cropType`; builtin: `region`, `association`,
`documents`; decision D14 of #236, with no visible-in-tables flag). It also commits
`apps/web/src/test/fixtures/defaultUploadFields.json`, the default configuration as the
route returns it.

The web already loads a per-country list on country selection: the layer categories.

- `getLayerCategories` (`apps/web/src/api/layerCategories.ts:8-17`) throws on `!ok`.
- `GET_CATEGORIES_URL` (`apps/web/src/config/env.ts:17-19`) is a build-time override.
- `DataContext` keeps `availableCategories` (`apps/web/src/context/DataContext.tsx:102-104`,
  `:371`). It fetches them with the layers in `fetchAvailableMaps` (`:584-611`), drops a
  stale response with a request counter (`:589`, `:610`), and polls in an effect keyed on
  `[locale, selectedCountry]` (`:640-651`).

`selectedCountry` comes from sessionStorage through `useSyncExternalStore` (`:388-392`),
so a page load with a stored country behaves like a selection.

Test environment:

- `src/test/setup.ts:16-46` stubs `fetch` to reject and fails any test that made an
  unexpected request.
- The real `DataProvider` is rendered by `src/test/renderWithDataProvider.tsx`, used in
  `src/context/DataContext.test.tsx` and
  `src/components/page/uploadData/useUploadSources.test.tsx`.
- Hook tests use `makeDataContext` (`src/test/renderWithData.tsx:12`).

## Goals / Non-Goals

**Goals:** load the selected country's fields into `DataContext` once per country, expose
them through a hook, and check the API's default against the web's template constants.

**Non-Goals:** any consumer or visible change, a web copy of the default, and polling.

## Decisions

### D-a. A separate fetch, keyed only on the country

The fields come from their own effect keyed on `[selectedCountry]`, not from
`fetchAvailableMaps`.

- The labels come in both languages, so a language change must not refetch.
- Decision 6 rules out polling, while maps poll every `AVAILABLE_MAPS_POLLING_INTERVAL`.
- A failure of `/fields` must not hide the layers, and the reverse holds too.

*Rejected:* adding it to the `Promise.all` of `fetchAvailableMaps` (`:598-601`). It would
poll, refetch on a language change, and couple the two failures.

### D-b. State and staleness

- `uploadFields: UploadField[] | null` and `uploadFieldsError: boolean` live in
  `DataContextValue`. The initial value (`DataContext.tsx` default value) is `null` and
  `false`.
- On a country change the effect resets them to `null` and `false`: the previous
  country's fields must never show under the new one. It then calls
  `getUploadFields(country)`.
- A request counter in a ref (`uploadFieldsFetch`) drops a response that isn't the latest
  one. The cleanup bumps it, like the maps effect's cleanup (`:646-650`).
- On a failure, `uploadFieldsError` becomes `true` (only for the latest request) and the
  error is logged with `console.error`, like the other fetches.
- There is no retry until the next country change or page load (decision 6).
- With no country selected, nothing is fetched and the state stays `null`.
- `resetAnalysis` doesn't touch it: it is configuration, not flow.

### D-c. Hook

`useUploadFields()` (`apps/web/src/hooks/useUploadFields.ts`) returns
`{ fields, loading, error }`:

- `fields` is `uploadFields`;
- `error` is `uploadFieldsError`;
- `loading` is `selectedCountry !== null && uploadFields === null && !uploadFieldsError`.

There are no other helpers yet: the consumers (CAMPOS-4 and later) add what they need.

### D-d. Template columns of each field and the parity check

`apps/web/src/utils/uploadFields.ts` exports `FIELD_COLUMNS`, typed against
`TemplateColumn` from `excel.ts:642`:

- `coordinates` → `["coordinatesFormat", "geometryType", "farmCoordinates"]`;
- `production` → `["productionQuantity", "productionQuantityUnit"]`;
- `documents` → the six `documentName/Url 1–3` columns, in template order;
- `producer` → `["producerName"]`;
- every other core or builtin field (`id`, `productionDate`, `productionDateEnd`, `area`,
  `cropType`, `region`, `association`) → its own id.

It also exports `templateColumnsOf(fields)`, which expands a list of fields into its
template columns in order. Custom fields are skipped: CAMPOS-4 decides their columns.

A test imports the fixture (as `src/utils/reportAcceptance.test.tsx:15` imports
`regressionResults.json`) and checks:

- `templateColumnsOf(default)` equals `TEMPLATE_COLUMNS` (`excel.ts:620`);
- the expanded required fields, as a set, equal `EXCEL_MANDATORY_HEADERS` (`excel.ts:757`);
- each single-column field's label, lowercased, is in its `headerKeywordsMappings` entry
  (`excel.ts:577`). `headerKeywordsMappings` is module-private today, so the test uses
  the exported `getHeaderKey` (`excel.ts:607`) on each label instead: the label must map
  back to the field's column.

Together with the API's own parity test, this ties the API default to the web's
constants.

### D-e. Environment variable

`GET_FIELDS_URL` = `process.env.NEXT_PUBLIC_GET_FIELDS_URL ||
\`${process.env.NEXT_PUBLIC_API_URL ?? "__NEXT_PUBLIC_API_URL__"}/fields\``, like
`GET_CATEGORIES_URL` (`env.ts:17-19`).

- It is listed in `apps/web/.env.template` (`:4`) and in the README env block
  (`apps/web/README.md:348`).
- It is a per-endpoint build-time override, so `entrypoint.sh`, `web.tf` and the
  `.env.*.example` files don't change (CLAUDE.md, Web conventions).

## Hazards (per touched file)

| File | Failure mode | Evidence |
|---|---|---|
| `apps/web/src/context/DataContext.tsx` | A response for the previous country lands after a country change and shows its fields under the new one | `DataContext.tsx:589-611` (request counter), test "ignores a response for the previous country" (`DataContext.test.tsx:224`) |
| `apps/web/src/context/DataContext.test.tsx`, `src/components/page/uploadData/useUploadSources.test.tsx` | A provider that selects a country now calls `/fields`, and the setup fails the test on an unmocked request | `src/test/setup.ts:16-46` |
| `apps/web/src/test/renderWithData.tsx` | `makeDataContext` must satisfy the new `DataContextValue` fields, or `tsc` fails in every hook test | `renderWithData.tsx:12-14` |
| `apps/web/src/config/env.ts` | None known; the runtime-variable trap doesn't apply to build-time overrides | CLAUDE.md, Web conventions |
| `apps/web/src/api/uploadFields.ts`, `interfaces/UploadField.ts`, `hooks/useUploadFields.ts`, `utils/uploadFields.ts` (new) | None known | — |
| `apps/web/.env.template`, `apps/web/README.md` | None known | — |

## Data shape / API contract

The web consumes `GET /fields` as specified in `add-upload-fields-registry`. It writes no
API shape by hand: `interfaces/UploadField.ts` re-exports `components["schemas"][...]`.

## Signal tracing

`uploadFieldsError` is a state flag:

- **Emitter:** the fields effect in `DataContext`.
- **Consumer:** `useUploadFields().error`. No component reads it yet; CAMPOS-4 will.
- **State change:** none beyond the flag.
- **External record:** `console.error` in the browser.

## Risks / Trade-offs

- [A fetch that fails leaves `uploadFields` null for the rest of the session's country] →
  This is intended (decision 6). Consumers must handle `null`, and changing the country
  or reloading retries.
- [Two parity tests in two languages] → Each is cheap and each catches its own drift: the
  API test catches a default that changed without the fixture, and the web test catches
  web constants that changed without the default.

## Migration Plan

Additive and invisible. Rollback means removing the fetch.

## Open Questions

None.

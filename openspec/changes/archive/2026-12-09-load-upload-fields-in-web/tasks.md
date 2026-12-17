Depends on `add-upload-fields-registry` being committed first (the generated types and
the fixture). Groups 1 and 2 write disjoint files. Group 3 touches `DataContext` and the
test helpers. Tests mock `@/api/uploadFields`, never `fetch` (CLAUDE.md, Testing).

Tripwires are **regression guards** for new behaviour: green on the post-change tree,
red under their named mutant (`falsify.mjs`). If prettier or the implementation forces a
different literal, adjust `--find` to the actual line and keep the same minimal edit.

## 1. Client, types and URL

Globs: apps/web/src/api/uploadFields.ts, apps/web/src/interfaces/UploadField.ts, apps/web/src/config/env.ts, apps/web/.env.template, apps/web/README.md

- [x] 1.1 `interfaces/UploadField.ts`: re-export `UploadField` (the union) and
  `CoreUploadField`, `BuiltinUploadField` and `CustomUploadField` from
  `components["schemas"]`, with the same header comment as `interfaces/LayerCategory.ts`.
- [x] 1.2 `config/env.ts`: add `GET_FIELDS_URL` after `GET_CATEGORIES_URL`, with a
  one-line comment (design D-e).
- [x] 1.3 `api/uploadFields.ts`: add `getUploadFields(country): Promise<UploadField[]>`,
  modelled on `getLayerCategories`: it builds the URL with `URLSearchParams` and throws
  `Error("Error on get upload fields")` on `!ok`.
- [x] 1.4 Add `NEXT_PUBLIC_GET_FIELDS_URL=` to `apps/web/.env.template` and a line to the
  README env block, next to `NEXT_PUBLIC_GET_CATEGORIES_URL`.

## 2. Field columns and the parity test

Globs: apps/web/src/utils/uploadFields.ts, apps/web/src/utils/uploadFields.test.ts

- [x] 2.1 `utils/uploadFields.ts`: add `FIELD_COLUMNS` (design D-d), typed
  `Record<CoreUploadField["id"] | BuiltinUploadField["id"], readonly TemplateColumn[]>`,
  with the `production` entry written on one line as
  `production: ["productionQuantity", "productionQuantityUnit"],`. Add
  `templateColumnsOf(fields)`, which skips custom fields.
- [x] 2.2 `utils/uploadFields.test.ts`: import `@/test/fixtures/defaultUploadFields.json`
  and assert the three parity checks of design D-d. Also assert that `templateColumnsOf`
  skips a custom field.
- [x] 2.3 **Tripwire (regression guard):**
  `--find 'production: ["productionQuantity", "productionQuantityUnit"],' --replace
  'production: ["productionQuantityUnit", "productionQuantity"],'` → the
  `TEMPLATE_COLUMNS` parity assertion turns red.

## 3. DataContext and hook

Globs: apps/web/src/context/DataContext.tsx, apps/web/src/context/DataContext.test.tsx, apps/web/src/hooks/useUploadFields.ts, apps/web/src/hooks/useUploadFields.test.tsx, apps/web/src/test/renderWithData.tsx, apps/web/src/components/page/uploadData/useUploadSources.test.tsx

- [x] 3.1 `DataContext.tsx`: add `uploadFields` and `uploadFieldsError` to
  `DataContextValue`, with doc comments, and to the default value (`null` and `false`).
  Add state, an `uploadFieldsFetch` ref with a `request` counter, and an effect on
  `[selectedCountry]` that:
  - resets both values;
  - fetches;
  - drops a stale response with the line
    `if (request !== uploadFieldsFetch.current.request) return;`;
  - sets the error flag on failure (design D-b).
  - Expose both values in the provider value.
- [x] 3.2 `test/renderWithData.tsx`: give `makeDataContext` `uploadFields: null` and
  `uploadFieldsError: false`.
- [x] 3.3 `hooks/useUploadFields.ts`: add the hook (design D-c).
- [x] 3.4 Add `vi.mock("@/api/uploadFields", () => ({ getUploadFields: vi.fn() }))`, with a
  default resolved value in `beforeEach`, to every test file that renders the real
  provider with a country: `context/DataContext.test.tsx` and
  `components/page/uploadData/useUploadSources.test.tsx`. Run the whole web suite to
  catch any other file the setup's unexpected-request check flags.
- [x] 3.5 `DataContext.test.tsx`, a new `describe("DataProvider upload fields")`:
  - nothing is requested without a country;
  - selecting CR requests `getUploadFields("CR")` once and exposes its result;
  - switching to PE clears the fields to `null` at once, and a pending CR response
    resolved afterwards (deferred from `src/test/deferred.ts`) is ignored;
  - a rejection leaves `null` with `uploadFieldsError: true`, while `availableMaps` still
    loads;
  - a poll interval (`poll()`) and a language change make no new request;
  - `resetAnalysis` keeps the fields.
- [x] 3.6 `hooks/useUploadFields.test.tsx`, with `makeDataContext`: check `loading` with a
  country and no fields, `fields` when loaded, `error` when flagged, and not loading
  without a country.
- [x] 3.7 **Tripwire (regression guard):**
  `--find 'if (request !== uploadFieldsFetch.current.request) return;' --replace ''` → the
  "pending CR response is ignored" test of 3.5 turns red.

## 4. Checks

Globs: apps/web/src/**

- [ ] 4.1 From `apps/web`, run `pnpm exec tsc --noEmit`, `pnpm run lint`, `pnpm test` and
  `pnpm run build`, and check that `src/api/schema.d.ts` matches `openapi.json` (CI's
  check). All are green.

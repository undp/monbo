## MODIFIED Requirements

### Requirement: Web unit-test toolchain

`apps/web` SHALL have a unit-test suite run by Vitest, with `@testing-library/react` for components and hooks. A `*.test.tsx` file SHALL run in a jsdom environment. A `*.test.ts` file SHALL run in a node environment, unless its first line asks for jsdom (`// @vitest-environment jsdom`). In jsdom, MUI's transitions SHALL last 0 ms and still run every callback, so no test waits for a fade. `pnpm test` in `apps/web` SHALL run the whole suite once and exit non-zero if any test fails. The root `pnpm test` SHALL run the API suite and the web suite. Test files SHALL import the test API from `vitest` explicitly, with no injected globals, and SHALL be type-checked by the same `tsc --noEmit` that checks the application. Tests SHALL resolve the `@/` import alias the same way as the application.

#### Scenario: Running the web suite

- **WHEN** a developer runs `pnpm test` in `apps/web`
- **THEN** Vitest runs every `*.test.ts` and `*.test.tsx` file under `src/` once, without watch mode
- **AND** the command exits non-zero if any test fails

#### Scenario: Running every suite from the root

- **WHEN** a developer runs `pnpm test` at the repository root
- **THEN** the API's pytest suite and the web's Vitest suite both run

#### Scenario: A type error in a test fails the type-check

- **WHEN** a test file passes a value of the wrong type to the code under test
- **THEN** `tsc --noEmit` in `apps/web` fails

#### Scenario: A test without a DOM

- **WHEN** a `*.test.ts` file with no environment comment reads `document`
- **THEN** it fails, naming `document`

#### Scenario: A dialog closes in a test

- **WHEN** a test closes an MUI dialog
- **THEN** the dialog reports that it closed (`onTransitionExited`) and leaves the page without waiting for its fade

## REMOVED Requirements

### Requirement: The upload templates parse

**Reason**: It also asked the suite to check that the static templates, removed when the
browser began to generate them, are still gone.
**Migration**: "The default upload templates parse" keeps everything else.

## ADDED Requirements

### Requirement: The default upload templates parse

The suite SHALL read the default upload templates, kept as test fixtures in `src/test/fixtures/upload-templates/` (`m1-upload-file-template-en.xlsx` and `-es.xlsx`, and option 3's `-geo-` ones), through `loadExcelFileFarmsData`, the same function the upload page uses. The templates generated from the default configuration SHALL equal these fixtures in rows 1 to 3. Every header in each template's header row SHALL map to a known farm attribute, the example row SHALL NOT be returned as a farm, and farm rows added after it SHALL be returned with their fields mapped.

#### Scenario: Empty template

- **WHEN** an unmodified template is loaded, in its own language, with a selected country
- **THEN** no farms and no error messages are returned

#### Scenario: Filled template

- **WHEN** a template gets one complete farm row after the example row, with two documents
- **THEN** one farm is returned with its producer, production date as an ISO string, coordinates and both documents, and no error messages

#### Scenario: A template header stops matching

- **WHEN** a header in a template is renamed so that no attribute recognizes it
- **THEN** the template test fails

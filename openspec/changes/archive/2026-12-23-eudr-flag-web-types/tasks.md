Group 1 and group 2 write disjoint files. Run web commands from `apps/web`. Mutants run with `node "${INVENTURES_PIPELINE_HOME:-$HOME/.inventures-pipeline}/current/runtime/falsify.mjs" --file <file> --find <find> --replace <replace> --test <test>` (paths relative to `apps/web`).

## 1. The EUDR helper and the form's fallback

Files: apps/web/src/utils/uploadFields.ts, apps/web/src/components/page/uploadData/manualFarm/ManualFarmModalForm.ts

- [x] 1.1 In `utils/uploadFields.ts`, add `DEFAULT_EUDR_FIELD_IDS` and `eudrFieldIds` exactly as in design D1 (one id per line is fine; keep the ids and their order).
- [x] 1.2 In `ManualFarmModalForm.ts`, give the `core` and `builtin` literal helpers `eudr: DEFAULT_EUDR_FIELD_IDS.has(id)` (design D2). No other change in this file.

## 2. Tests and type-check

Globs: apps/web/src/test/factories.ts, apps/web/src/**/*.test.ts, apps/web/src/**/*.test.tsx

- [x] 2.1 `utils/uploadFields.test.ts`, in "the API's default upload fields":
  - **fix tripwire** (new behaviour, red before) "mark the fields the web falls back to for the EUDR": `eudrFieldIds(fields)` equals `DEFAULT_EUDR_FIELD_IDS` and `eudrFieldIds(null)` is `DEFAULT_EUDR_FIELD_IDS`. Mutant: `--file src/utils/uploadFields.ts --find '"cropType",' --replace '' --test src/utils/uploadFields.test.ts` (adjust `--find` to the exact line of `"cropType"` inside `DEFAULT_EUDR_FIELD_IDS`; it must not touch `FIELD_COLUMNS`);
  - in a new `describe("eudrFieldIds")`, "follows the country's flags": the default fields with `region` set to `eudr: true` and `cropType` to `eudr: false` give a set with `region` and without `cropType`;
  - add `eudr: false` to the custom literal of "templateColumnsOf skips a custom field".
- [x] 2.2 Add `eudr: false` to each typed `UploadField` literal of: `test/factories.ts` (`makeCustomField`), `utils/uploadFieldsReader.test.ts` (`custom`), `utils/reportFields.test.tsx` (its custom builder), `utils/uploadSources.test.ts` (`RFA_FIELDS`), `utils/farmFieldRows.test.ts` (`custom`), `utils/report/farmFields.test.ts` (its custom builder), `components/page/territorialAnalysis/FarmDetails.test.tsx` (`custom`) and `components/page/uploadData/useUploadSources.test.tsx` (`COLOMBIA_FIELDS`). Never replace a literal with an `as` cast.
- [x] 2.3 Run `pnpm exec tsc --noEmit`. If it flags another `UploadField` literal without `eudr`, fix it the same way (only test files may need it; a production file flagged here is a `PLAN CONFLICT:`). Done when `tsc` is clean and `pnpm test` passes (the API's half of the batch must already be applied).

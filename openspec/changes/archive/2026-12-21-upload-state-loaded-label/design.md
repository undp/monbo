## Context

`FarmRowsTable.tsx:233` prints `t("common:farmsUpload:table:states:${state}")`, coloured by `STATE_COLOR` (`valid: FLOW_COLORS.ok`, `#1e7a45`, already green; `FarmRowsTable.tsx:67`). `FarmsUploadStep.tsx:275` and `MethodButton.tsx:129` print `common:farmsUpload:validOfLoaded`.

## Decisions

1. **Texts** (keys unchanged):
   - `farmsUpload.table.states.valid`: es `Cargada`, en `Loaded`.
   - `farmsUpload.validOfLoaded_one` / `_other`: es `{{valid}} de {{count}} sin errores`, en `{{valid}} of {{count}} without errors`.
2. **Colour**: unchanged; a test pins that the «Cargada» cell is drawn in `FLOW_COLORS.ok` (`rgb(30, 122, 69)`), so the green the user asked for is guarded.
3. **No code change** beyond the locale files: the components already read these keys.

### Rejected alternatives

- «Lista» / "Ready": suggests the analysis is ready.
- «Sin errores» as the row state: the table already has «Con error»; «Cargada» says what happened to the row.

## Hazards (per touched file)

- `locales/{es,en}/common.json`: parity test (`src/locales/locales.test.ts`); the Spanish state stays feminine, after "parcela" (farm-upload).
- Tests asserting «Válida», "Valid", «válidas» or "of N valid" must change to the new texts, not be deleted.
- `docs/onboarding.md` and `docs/architecture.md` quote «Válida» and «V de N válidas»: the documenter updates them.

## Signal tracing

- **Emitter:** the upload list's row state and the method/drop summaries.
- **Consumer:** the user reading the list.
- **State change / external record:** none.

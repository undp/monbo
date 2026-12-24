Groups 1–3 write disjoint files, except the locale files, which groups 1 and 3 both extend (different keys). Group 4 writes test files only. Run web commands from `apps/web`. Mutants run with `node "${INVENTURES_PIPELINE_HOME:-$HOME/.inventures-pipeline}/current/runtime/falsify.mjs" --file <file> --find <find> --replace <replace> --test <test>` (paths relative to `apps/web`). Needs `eudr-flag-web-types` applied.

## 1. The mark

Files: apps/web/src/components/reusable/EudrMark.tsx, apps/web/src/locales/es/common.json, apps/web/src/locales/en/common.json

- [x] 1.1 Create `components/reusable/EudrMark.tsx` as design D1: colors from `MONBO_COLORS`, size from `FONT_SIZE.xs`, no outline. Add `eudrMark` ("EUDR") to both `common.json`.

## 2. Manual form

Files: apps/web/src/components/page/uploadData/manualFarm/ManualFarmModalForm.ts, apps/web/src/components/page/uploadData/manualFarm/ManualFarmFields.tsx, apps/web/src/locales/es/manualFarm.json, apps/web/src/locales/en/manualFarm.json

- [x] 2.1 In `ManualFarmModalForm.ts`, add `eudr: boolean` to every `FormItem` variant and set it in `formLayout` per the table of design D2, from `const eudrIds = eudrFieldIds(fields);`. Write the production items' flag exactly as `eudr: eudrIds.has("production")`. `coreItem` takes the flag as a parameter. `fieldLabel` doesn't change.
- [x] 2.2 In `ManualFarmFields.tsx`, add `labelWithMark` (design D2), written with `eudr ? (` as its condition, and use it for every rendered label: `textField` (which takes the item's `eudr`), the crop type's `Autocomplete`, and `renderCustom`. Add the `eudrNote` line under the two sections. Don't change `required` anywhere.
- [x] 2.3 Add `fields.eudrNote` to both `manualFarm.json` with the copy of the design.

## 3. Geo file help

Files: apps/web/src/utils/geoAttributes.ts, apps/web/src/components/page/uploadData/GeoFileFieldsHelp.tsx, apps/web/src/locales/es/common.json, apps/web/src/locales/en/common.json

- [x] 3.1 In `geoAttributes.ts`, add `eudr: boolean` to `GeoColumn` (doc comment: "Marked as needed for the EUDR; never changes what is read or required") and set it as design D3, from `const eudrIds = eudrFieldIds(fields);`. Write the production columns' flag exactly as `eudrIds.has(id)` and the producer's as `eudrIds.has("producer")`. Keep the order in which names are claimed.
- [x] 3.2 In `GeoFileFieldsHelp.tsx`, add `eudr` to `HelpRow` (`false` for the ID and country rows, `column.eudr` otherwise), render `{row.eudr && <EudrMark />}` after the star, and add a note with `common:geoFile:help:eudr` right after the `mandatory` note.
- [x] 3.3 Add `geoFile.help.eudr` to both `common.json` with the copy of the design. Done when `src/locales/locales.test.ts` passes.

## 4. Tests

Files: apps/web/src/components/page/uploadData/manualFarm/ManualFarmModalForm.test.ts, apps/web/src/components/page/uploadData/manualFarm/ManualFarmModal.test.tsx, apps/web/src/utils/geoAttributes.test.ts, apps/web/src/components/page/uploadData/GeoFileFieldsHelp.test.tsx

- [x] 4.1 `ManualFarmModalForm.test.ts`, in `describe("formLayout")`:
  - **fix tripwire** (new behaviour, red before) "marks the EUDR items as the country does, and the default without fields": with the default fields and with `null`, the items with `eudr` are `producerName`, `productionDate`, `productionQuantity`, `productionQuantityUnit` and `cropType`; `id` and a point's `area` are not. Mutant: `--file src/components/page/uploadData/manualFarm/ManualFarmModalForm.ts --find 'eudr: eudrIds.has("production")' --replace 'eudr: false' --test src/components/page/uploadData/manualFarm/ManualFarmModalForm.test.ts`;
  - "keeps an optional EUDR field optional": `region` with `eudr: true` and `required: false` lands in `optional` with `eudr: true`;
  - "follows a field not marked": `cropType` with `eudr: false` gives `eudr: false`.
- [x] 4.2 `ManualFarmModal.test.tsx`:
  - **fix tripwire** "shows the EUDR mark after the label of the marked fields": with the default fields in Spanish, the inputs named `/^Fecha producción \(inicio\) ?EUDR/` and `/^Nombre productor ?EUDR/` exist; no input named `/^Región ?EUDR/`; the note «EUDR: dato necesario para la debida diligencia EUDR. Puedes agregar la parcela sin él.» is shown. Mutant: `--file src/components/page/uploadData/manualFarm/ManualFarmFields.tsx --find 'eudr ? (' --replace 'false ? (' --test src/components/page/uploadData/manualFarm/ManualFarmModal.test.tsx`;
  - **regression guard** "an empty optional EUDR field doesn't block the farm": `region` marked for the EUDR and optional, left empty, the farm is added (`onSave` called). Mutant (post-change tree): `--file src/components/page/uploadData/manualFarm/ManualFarmModalForm.ts --find 'const { required } = field;' --replace 'const required = field.required || field.eudr;'`;
  - every existing test keeps passing unchanged (labels are matched by prefix).
- [x] 4.3 `geoAttributes.test.ts`: **fix tripwire** "marks the EUDR columns as the country does, and the default without fields": with the default fields and with `null`, `Object.fromEntries(columns.map((c) => [c.column, c.eudr]))` is `true` for `producerName`, `productionDate`, `productionQuantity`, `productionQuantityUnit`, `cropType` and `false` for the rest; with `region` marked it is `true` for `region`; a custom field follows `field.eudr`. Mutant: `--file src/utils/geoAttributes.ts --find 'eudrIds.has("producer")' --replace 'false' --test src/utils/geoAttributes.test.ts`.
- [x] 4.4 `GeoFileFieldsHelp.test.tsx`: update the cell texts of the marked rows (`"Nombre productor *EUDR"`, `"Fecha producción *EUDR"`, …) and keep `"ID de la parcela"`, `"Región"` and `"Documentos"` without it; add "marks a custom field marked for the EUDR" (`makeCustomField({ id: "cert_rfa", eudr: true })` → `"Certificación RFAEUDR"`), "marks the default without fields" (`renderHelp(null)`) and the note's text. **Fix tripwire**. Mutant: `--file src/components/page/uploadData/GeoFileFieldsHelp.tsx --find '{row.eudr && <EudrMark />}' --replace '' --test src/components/page/uploadData/GeoFileFieldsHelp.test.tsx`.
- [x] 4.5 Done when `pnpm exec tsc --noEmit`, `pnpm run lint` and `pnpm test` pass (including `typeScale.test.ts`, `focusRing.test.tsx` and `locales.test.ts`).

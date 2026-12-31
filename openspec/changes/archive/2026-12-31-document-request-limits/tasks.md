Run web commands from `apps/web`. Groups 1 and 2 are disjoint.

## 1. Help texts

Files: apps/web/src/content/documentation/es/upload.md, apps/web/src/content/documentation/en/upload.md, apps/web/src/content/documentation/es/validation.md, apps/web/src/content/documentation/en/validation.md

- [x] 1.1 Append the upload texts of design D1 to the **Límites** / **Limits**
  paragraph, inside its `:::details` block.
- [x] 1.2 Append the validation texts of design D1 to "Más detalle: estados y nuevas
  cargas" and its English twin, inside the block.

## 2. Test

Files: apps/web/src/utils/documentation.test.ts

Every mutant runs through
`node "${INVENTURES_PIPELINE_HOME:-$HOME/.inventures-pipeline}/current/runtime/falsify.mjs" --file <f> --find <s> --replace <s> --test <t>`
(paths from the repo root).

- [x] 2.1 **Fix tripwire**: the upload section's "More detail", in both languages,
  states 5,000 farms, 10,000 ha, 50,000 vertices and 50 km ("5.000", "10.000 ha",
  "50.000", "50 km" in es; "5,000", "10,000 ha", "50,000", "50 km" in en), and the
  validation section's first "More detail" mentions repeated farms ("repetidas" /
  "repeated"). Red pre-change. Mutant: `--file
  apps/web/src/content/documentation/es/upload.md --find "50 km de lado a lado"
  --replace "de lado a lado"`.
- [x] 2.2 The existing documentation tests (word cap, sections, "parcela") stay green.

## 3. Checks

- [ ] 3.1 From `apps/web`: `pnpm exec vitest run src/utils/documentation.test.ts` and
  `pnpm run lint`.

Run web commands from `apps/web`. This change needs the regenerated `schema.d.ts` from
`limit-farm-size`, which comes first in the same PR. Groups 1 and 2 are disjoint.

## 1. Texts

Files: apps/web/src/utils/parseRefusalMessage.ts, apps/web/src/locales/es/common.json, apps/web/src/locales/en/common.json

- [x] 1.1 Add `too_many_farms`, `area_over_limit` and `too_many_vertices` to
  `PARSE_REFUSAL_CODES`.
- [x] 1.2 Add the three keys under `parseRefusals` in `es` and `en` with the texts of
  the proposal, using `{{max, number(useGrouping: always)}}`,
  `{{maxHa, number(useGrouping: always)}}` and
  `{{maxVertices, number(useGrouping: always)}}` (design D2).

## 2. Tests

Files: apps/web/src/utils/parseRefusalMessage.test.ts

Every mutant runs through
`node "${INVENTURES_PIPELINE_HOME:-$HOME/.inventures-pipeline}/current/runtime/falsify.mjs" --file <f> --find <s> --replace <s> --test <t>`.

- [x] 2.1 **Fix tripwire**: `area_over_limit` for `F08` with `maxHa: 10000` reads, in
  Spanish, exactly «La parcela F08 supera el máximo de 10.000 ha.». Red pre-change: the
  code is unknown, so the generic text shows. Mutant: `--file
  src/locales/es/common.json --find "{{maxHa, number(useGrouping: always)}}" --replace "{{maxHa}}"`.
- [x] 2.2 **Fix tripwire**: `too_many_vertices` for `F08` with `maxVertices: 50000`
  reads, in English, exactly "The polygon of farm F08 has more than 50,000 vertices.".
  Mutant: `--file src/locales/en/common.json --find "{{maxVertices, number(useGrouping: always)}}"
  --replace "{{maxVertices}}"`.
- [x] 2.3 **Fix tripwire**: `too_many_farms` with `max: 5000` reads, in Spanish,
  exactly «Puedes subir hasta 5.000 parcelas a la vez. Sube las parcelas en partes.».
  Mutant: `--file src/utils/parseRefusalMessage.ts --find "  too_many_farms: true,"
  --replace ""` (the code becomes unknown and the generic text shows; run with
  `pnpm exec vitest run`, which does not type-check).
- [x] 2.4 Run `src/locales/locales.test.ts`: parity green.

## 3. Checks

- [ ] 3.1 From `apps/web`: `pnpm exec tsc --noEmit`, `pnpm run lint`, `pnpm test`,
  `pnpm run build`, and the `schema.d.ts` check.

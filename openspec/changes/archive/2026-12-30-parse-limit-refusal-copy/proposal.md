## Why

`limit-farm-size` adds three coded refusals to `POST /farms/parse`: `too_many_farms`,
`area_over_limit` and `too_many_vertices`. The web lists every code the API can answer
in `PARSE_REFUSAL_CODES`, whose `satisfies Record<ParseRefusal["code"], true>`
(`apps/web/src/utils/parseRefusalMessage.ts:8-35`) stops type-checking until each new
code has a text. Without one, the user would see the generic upload error instead of
which farm failed and why.

## What Changes

- The upload notice shows the three refusals in the page's language, naming the farm
  and the limit, with the limit's thousands grouped per language ("10.000" in Spanish,
  "10,000" in English):
  - `too_many_farms`: «Puedes subir hasta {{max}} parcelas a la vez. Sube las parcelas
    en partes.» / "You can upload up to {{max}} farms at a time. Upload the farms in
    parts."
  - `area_over_limit`: «La parcela {{farmId}} supera el máximo de {{maxHa}} ha.» /
    "Farm {{farmId}} is over the {{maxHa}} ha limit."
  - `too_many_vertices`: «El polígono de la parcela {{farmId}} tiene más de
    {{maxVertices}} vértices.» / "The polygon of farm {{farmId}} has more than
    {{maxVertices}} vertices."

## Non-goals

- Any API change: the codes come from `limit-farm-size`.
- Texts for the 422/400 of `/analyze` and `/validate`: only a caller that skips the
  parse can get them, and the web always parses first.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `farm-upload`: the upload notice says when a request or a farm is over the limits.

## Impact

- Web: `apps/web/src/utils/parseRefusalMessage.ts`, `apps/web/src/locales/es/common.json`,
  `apps/web/src/locales/en/common.json` and `apps/web/src/utils/parseRefusalMessage.test.ts`.

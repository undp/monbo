## Context

`parseRefusalMessage` (`apps/web/src/utils/parseRefusalMessage.ts:55-67`) shows
`common:parseRefusals:<code>` with the refusal's params, through `apiParamsOptions`
(`apps/web/src/utils/apiParams.ts:7-15`, which passes them as `replace` values) and
`AS_TEXT` (`apps/web/src/utils/asText.ts`, `escapeValue: false`). An unknown code, or a
translation that throws, falls back to the generic text. The texts live under
`parseRefusals` in `locales/{es,en}/common.json` (for example `area_out_of_range` at
line 101 and `too_many_farms_without_id` at line 95 of each file).

## Decisions

### D1. Three keys, one per code

Add `too_many_farms`, `area_over_limit` and `too_many_vertices` to
`PARSE_REFUSAL_CODES` and to `parseRefusals` in both locale files, with the texts in
the proposal.

### D2. Grouped thousands through i18next's `number` formatter

The limits are 5,000, 10,000 and 50,000, so a raw `{{maxHa}}` would read "10000". The
three texts use `{{max, number(useGrouping: always)}}`,
`{{maxHa, number(useGrouping: always)}}` and
`{{maxVertices, number(useGrouping: always)}}`. i18next (^27, `apps/web/package.json:38`)
formats them with `Intl.NumberFormat` in the page's language. `useGrouping: always` is
needed because plain `es` does not group a 4-digit number ("5000"), while the app's
own numbers use `es-CL` (`apps/web/src/utils/numbers.ts:10-13`), which does ("5.000").
Checked in node: es → "5.000" and "50.000", en → "5,000". Nothing else changes in
`parseRefusalMessage`. If the test instance (`createTestI18n`) doesn't apply the
formatter, that is a `PLAN CONFLICT`, not a reason to drop the grouping silently.

### Alternatives rejected

- **Formatting the numbers in the API.** `params` carry numbers on purpose; the
  language is the web's.
- **Raw numbers, like `too_many_farms_without_id`.** "10000 ha" is harder to read, and
  these are the first limits a user is likely to hit.

## API contract / Data shape

N/A: the codes and params are defined in `limit-farm-size`.

## Hazards

| File | Failure mode | Evidence |
|---|---|---|
| `apps/web/src/utils/parseRefusalMessage.ts` | A code missing from `PARSE_REFUSAL_CODES` fails `tsc`. | `parseRefusalMessage.ts:35` |
| `apps/web/src/locales/es/common.json`, `en/common.json` | A key in only one locale fails translation parity. | `apps/web/src/locales/locales.test.ts`, CLAUDE.md |
| `apps/web/src/utils/parseRefusalMessage.test.ts` | None known. | — |

## Signal tracing

N/A: this change consumes the refusal codes traced in `limit-farm-size` and emits none.

## Risks / Trade-offs

None beyond the copy itself.

## Migration

None.

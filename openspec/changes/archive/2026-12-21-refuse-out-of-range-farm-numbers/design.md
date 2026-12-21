## Context

`parse_float_string` (`apps/api/app/utils/numbers.py:20-44`) checks a text number against `NUMBER_FORMATS[locale]` and converts it with `float`. Its grouped alternative, `\d{1,3}(\.\d{3})*` in `es` and `\d{1,3}(,\d{3})*` in `en` (`numbers.py:4-5`), accepts a first group `0` or `012`, so `"0.500"` (es) becomes `0500` → 500. `float` of a very long digit string returns `inf` without raising.

`validate_area` (`apps/api/app/modules/farms/validations.py:260-290`) returns `parsed if parsed != 0 else None`; `validate_production_quantity` (`validations.py:184-199`) returns the parsed value. Neither checks sign or finiteness. Reproduced on `dev` (f07e9ca9) with the client of `tests/modules/farms/test_number_format.py`: `area="9"*400` → 200 with `polygon.area: None`; `productionQuantity="9"*400` → 200 with `production: None`; `area="0.500"` (es) → area 5,000,000 m²; `productionQuantity="0,500"` (en) → 500; `area="-3"` → 400 `polygon_generation_error` "math domain error"; `productionQuantity="-5"` → 200 with `-5.0`.

Refusals go through `refuse(code, message, **params)` and `ParseRefusalCode` (`apps/api/app/models/farms.py:163-187`), and the web maps every code to a text in `PARSE_REFUSAL_CODES` (`apps/web/src/utils/parseRefusalMessage.ts:7-31`, `satisfies Record<ParseRefusal["code"], true>`, so a new code fails `tsc` until it has a text).

## Goals / Non-Goals

**Goals:**
- No zero-led first group of thousands in either locale.
- A negative or non-finite area or production quantity is a 400 with its own code and a message that says why.

**Non-Goals:**
- The web readers and the manual form (next change, `mark-out-of-range-numbers-in-rows`).
- Custom `number` fields' sign: they stay free to be negative.
- An upper bound on finite values, or a zero production quantity.
- The i18next params refactor (`pass-api-params-as-i18n-replace`).

## Decisions

1. **Grammar.** Grouped alternative becomes `[1-9]\d{0,2}(\.\d{3})*` (es) and `[1-9]\d{0,2}(,\d{3})*` (en); the ungrouped alternative `\d+(,\d+)?` / `\d+(\.\d+)?` is unchanged, so `"0,5"` (es), `"0.5"` (en) and `"0500"` still read. Rejected: treating `"0.500"` as ambiguous (the user chose a format error: a group of thousands never starts with 0, so nothing is ambiguous) and reading it as 0.5 (contradicts the comma-only rule).
2. **Range check in the validators, not in `parse_float_string`.** `parse_float_string` keeps parsing; `validate_area` and `validate_production_quantity` check `math.isfinite(value) and value >= 0` after parsing, for text and JSON numbers alike, and raise `refuse("area_out_of_range" | "production_quantity_out_of_range", ..., farmId=farm_id, value=str(raw)[:MAX_ECHOED_DATE])`. The English `message` says "must be a positive, finite number". Rejected: one shared `number_out_of_range` code with a `field` param (the web texts per field read better and match `invalid_area` / `invalid_production_quantity`), and reusing `invalid_area` (its text gives the decimal hint, not the real reason).
3. **Zero.** Area 0 keeps returning `None` (default point area); production quantity 0 is accepted. The message says "positivo y finito" as the user chose; it never shows for 0, which is not refused.
4. **Texts.** es: «La superficie de la parcela {{farmId}} ({{value}}) debe ser un número positivo y finito.» / «La cantidad de producción de la parcela {{farmId}} ({{value}}) debe ser un número positivo y finito.» en: "The area of farm {{farmId}} ({{value}}) must be a positive, finite number." / "The production quantity of farm {{farmId}} ({{value}}) must be a positive, finite number." Placeholders `farmId` and `value` match the params `refuse` sends.

## API contract

`POST /farms/parse`: 400 `ParseRefusalResponse` gains two `code` values, `area_out_of_range` and `production_quantity_out_of_range`, with `params` `{farmId: str, value: str}`. Request unchanged. Regenerate `openapi.json` and `schema.d.ts` with `pnpm contracts` and commit them with the model.

Data shape: N/A, no stored data. Cross-stack wiring: the web's `PARSE_REFUSAL_CODES` and the `parseRefusals` locale keys.

## Hazards

- `apps/api/app/utils/numbers.py`: the web keeps a copy of the grammar (`apps/web/src/utils/fieldValues.ts:49-54`, "keep them the same"); until the next change of this batch lands the two differ, which is fine inside one PR (squash merge) but both must end equal.
- `apps/api/app/modules/farms/validations.py`: refusals must stay 400 with `from exc` chaining (CLAUDE.md, API conventions); last touched in #304, which added `refuse`.
- `apps/api/app/models/farms.py`: a contract change; CI fails both jobs when `openapi.json` or `schema.d.ts` is stale (CLAUDE.md, "A contract change commits the model, openapi.json and schema.d.ts together").
- `apps/web/src/utils/parseRefusalMessage.ts`: the `satisfies` record forces a text per code; the params of a refusal go through `replace` (#304, `parseRefusalMessage.ts:44-56`) — keep it.
- `apps/web/src/locales/{es,en}/common.json`: translation parity (`src/locales/locales.test.ts`).
- Regression and numeric baseline: no regression farm has a negative, zero-led or overflowing number (regression areas are machine numbers); if `tests/regression` or `tests/test_numeric_baseline.py` turn red, that is a defect to report, never a reason to regenerate.

## Risks / Trade-offs

- A user who wrote `"0.500"` meaning half a hectare in Spanish now gets an error instead of a silent 500 ha. That is the intent.
- Custom number fields lose the zero-led grouped form too; nobody writes `"0.500"` meaning 500.

Signal tracing: N/A, the change adds refusal codes inside an existing signal (`ParseRefusal`), whose emitter (API), consumer (`parseRefusalMessage`), state (the upload page leaves loading with the notice) and record (the notice) are unchanged.

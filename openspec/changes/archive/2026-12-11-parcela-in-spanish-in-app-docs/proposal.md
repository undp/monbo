## Why

The Spanish interface now calls the unit of analysis "parcela" (`parcela-in-spanish-ui-text`).
The methodology page that Monbo shows inside the app (`/methodology`, from
`src/content/documentation/es/`) still says "finca" 68 times and quotes interface texts
that no longer exist, such as "Agregar finca manualmente" and the "Coordenadas finca" header.

## What Changes

- The seven Spanish documentation sections say "parcela"/"parcelas" instead of
  "finca"/"fincas" (68 mentions in `area`, `calculation`, `categories`, `limits`, `upload`
  and `validation`; `layers` has none).
- Interface texts quoted in them follow the new strings.
- A test keeps "finca" out of the Spanish documentation.
- English documentation is unchanged.

## Capabilities

### New Capabilities

(none)

### Modified Capabilities

- `methodology-documentation`: adds the requirement that the Spanish sections say "parcela", never "finca".

## Impact

- Web: six files under `src/content/documentation/es/` and `src/utils/documentation.test.ts`.
- `docs/` (repository documentation) is out of scope: the documenter updates it once over
  the whole batch.

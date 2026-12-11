## Why

The Spanish app calls the unit of analysis "finca", which fits coffee in Costa Rica or
Colombia but not cattle, palm or rubber, nor the countries where the word is "predio",
"chacra" or "lote". The EUDR's Spanish text calls it "parcela" ("plot of land" in English),
and the report already uses that word where it cites the regulation. Monbo adopts
"parcela" as its generic Spanish term.

## What Changes

- Every Spanish UI string in `src/locales/es/` that says "finca"/"fincas" says
  "parcela"/"parcelas" instead (about 63 strings across `common`, `admin`, `manualFarm`,
  `methodology` and `polygonValidation`). Both words are feminine, so articles and
  agreement stay as they are.
- A test keeps "finca" out of the Spanish locales from now on.
- English keeps "farm". "Polígono" and "punto", which name the geometry, stay.

## Capabilities

### New Capabilities

(none)

### Modified Capabilities

- `farm-upload`: the empty upload footer's message reads "Sube o dibuja al menos una
  parcela.".

## Impact

- Web: five `src/locales/es/*.json` files, `src/locales/locales.test.ts`, and the tests
  that assert those Spanish strings.
- No API, contract or English change. Code identifiers (`farm`, `farmId`, `manualFarm`, …)
  stay.

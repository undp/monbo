# Tasks — open-ring-reader-check

Run commands from `apps/web`.

## 1. Fix tripwires (write first, observe red)
Files: apps/web/src/utils/uploadFieldsReader.test.ts

- [x] 1.1 In `src/utils/uploadFieldsReader.test.ts` (it holds the workbook helpers), page in Spanish. **Fix tripwires**, observed red with `pnpm exec vitest run src/utils/uploadFieldsReader.test.ts` on the pre-change tree:
  - a GeoJSON Polygon row with 4 positions, last ≠ first → the source's problems contain the spec's Spanish text with that row number (pre-change: no problem);
  - a WKT `POLYGON ((0 0, 1 0, 1 1, 0 1))` row → the open-polygon error;
  - a GeoJSON MultiPolygon whose second polygon's ring is open → the open-polygon error.
- [x] 1.2 Same file, **regression guards**: a closed GeoJSON polygon and a closed WKT polygon give no coordinates error; unreadable GeoJSON keeps only `invalidCoordinates`. Minimal mutant (post-change `src/utils/excel.ts`): `--find 'first[0] !== last[0] || first[1] !== last[1]' --replace 'false'` → red (write the comparison with that exact text).

## 2. Check and message
Files: apps/web/src/utils/excel.ts, apps/web/src/locales/es/common.json, apps/web/src/locales/en/common.json

- [x] 2.1 `excel.ts`: `hasOpenRing` and its use in the coordinates block (design.md Decisions 1–2).
- [x] 2.2 `locales/{es,en}/common.json`: `parseFileError.openRing` (Decision 3).

## 3. Verify
Files: (none written)

- [ ] 3.1 From `apps/web`: `pnpm exec tsc --noEmit`, `pnpm run lint`, `pnpm test`. All green (includes `uploadExamples.test.ts` and locale parity).
- [x] 3.2 Run the mutant of 1.2 with `falsify.mjs` and record it red.

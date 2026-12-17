Mutants run from the repository root with
`node "$HOME/.inventures-pipeline/current/runtime/falsify.mjs" --file <path> --find <literal> --replace <literal> --test <test path>`.
A fix tripwire must be seen failing on the tree before the change it covers.

## 1. The column

Files: apps/web/src/components/page/polygonsValidation/ValidationResultsTable.tsx, apps/web/src/components/page/polygonsValidation/ValidationResultsTable.test.tsx, apps/web/src/locales/*/polygonValidation.json

- [x] 1.1 In `ValidationResultsTable.test.tsx`, a new test renders farms from an Excel, a drawing and no source: the headers are exactly ID, Productor, Cultivo, Producción, Área, Tipo and Estado, and neither "fincas.xlsx" nor "Dibujo" is in the table, in any tab. Fix tripwire. Mutant: put the column back with `--file apps/web/src/components/page/polygonsValidation/ValidationResultsTable.tsx --find 'attr: "status",' --replace 'attr: "origin", header: "Origen", headerText: "Origen", render: ({ farm }) => farm.origin?.fileName }, { attr: "status",'`.
- [x] 1.2 Update the tests that read the column: "shows the area after the validation, and its origin" keeps its area checks with one "—" per row instead of two; "clamps the origin…" keeps only that Tipo sorts.
- [x] 1.3 Remove the column, `originText`, `EMPTY_CELL` and the two keys in both languages.

## 2. Checks

- [ ] 2.1 From `apps/web`: `pnpm exec tsc --noEmit`, `pnpm run lint` and `pnpm test` exit 0.

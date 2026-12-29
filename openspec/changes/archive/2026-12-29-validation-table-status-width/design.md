## Context

`ValidationResultsTable.tsx:55-56` defines `NARROW = { width: "1%", whiteSpace: "nowrap" }` with the comment "so the producer and status get the rest of the row". ID (`:307-308`), Producción (`:341-342`), Área (`:367-368`) and Tipo (`:375-376`) use it; Productor, Cultivo and Estado don't. With Cultivo and Producción hidden (`:276-277`), Productor and Estado split the free width. The status cell (`:120-165`) is a chip plus, for some kinds, an action button laid out with `justifyContent: "space-between"` and `flexWrap: "wrap"`.

## Decisions

- Estado gets `headerSx: NARROW, cellSx: NARROW`. The browser then gives the leftover width only to the columns without a width: Productor, and Cultivo when shown. The chip and its action button stay side by side (`nowrap` on the cell keeps the column as wide as both).
- The comment on `NARROW` changes to say the producer (and the crop) get the rest of the row.
- *Rejected:* a fixed width for Productor. Producer names vary from a few letters to a full cooperative name, and a fixed width would bring the same gap back on wide screens.
- *Rejected:* filling the gap only when the two columns are hidden. The column being as wide as its content is right in both layouts; one rule is simpler.

Data shape, API contract, cross-stack wiring: N/A — a layout change in one web component.

## Hazards

- `apps/web/src/components/page/polygonsValidation/ValidationResultsTable.tsx`: a long status ("Validado manualmente" plus its "Deshacer" action) with `nowrap` makes the column wider; the table already scrolls sideways inside `FlowDataTable` when it doesn't fit, and phones use cards (`validation-results` spec, "On a phone each validated farm is a card"), so nothing is cut.
- `apps/web/src/components/page/polygonsValidation/ValidationResultsTable.test.tsx`: no known hazard; the new assertion reads the header's computed width.

## Risks

- [jsdom computes the emotion style] → `toHaveStyle({ width: "1%" })` reads the computed style emotion injects; if jsdom can't resolve it, the test asserts the `sx` through the rendered class instead (the coder checks it is red with the mutant).

## Why

The last row of the results table counts, per layer, only the farms without findings. To know how many have deforestation, the user has to subtract, and the subtraction is wrong when some farm has no data.

## What Changes

- The row is labelled "Total" and shows, under each layer, a green counter with the farms without findings and a red one with the farms with findings, both always.
- When a layer has farms with no data or not assessable, a gray counter says how many ("2 sin dato"), so the three always add up to the farms of the table.
- Each counter's tooltip names the result in its category's words ("Libre de deforestación: 9", "Dentro de un área protegida: 1").
- The map's layer selector shows the same counters, since it uses the same component.

## Non-goals

- A total that adds up several layers. It was removed in December 2026 because it read as contradicting the per-layer totals.
- Counting the filtered rows: the row still hides during a search or with a filter.
- The report's summary page and the downloads.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `territorial-analysis`: the totals row and the map's layer selector show the counters by result class.
- `results-data-table`: the totals row's name in a scenario.

## Impact

Web only: the counters' component and hook, `LayerResultsTable`, `ResultsMapSelector` and `locales/{es,en}/territorialAnalysis.json`. No API or data change.

## Why

`fix-excel-finding-precision` changed the Excel finding cell from "rounded to 4 decimals" to 12
significant digits (never 0 for a finding above 0) in `results-export`, but
`openspec/specs/product-configuration/spec.md` ("Threshold-dependent percentages are displayed
consistently") still describes the column as "rounded to 4 decimal places". The two live specs
contradict each other. Finding r4789536136 of the review of PR #232.

## What Changes

- The `product-configuration` requirement describes the Excel finding column the same way
  `results-export` does. Spec text only.

## Non-goals

- Any code change: the behaviour already shipped in `fix-excel-finding-precision`.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `product-configuration`: the sentence about the Excel finding column matches `results-export`.

## Impact

- `openspec/specs/product-configuration/spec.md` only.

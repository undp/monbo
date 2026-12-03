## Context

The Excel finding column is defined in `results-export` ("Layer results are exported by category and
layer") and only mentioned, as an exception to the text rules, in `product-configuration`
(`openspec/specs/product-configuration/spec.md:63`). The mention kept the old rounding.

## Decisions

- Rewrite the mention to the new rule and point at `results-export`, so the rule lives in one place.

## API contract / data shape / cross-stack wiring

N/A: spec text only.

## Hazards

- `openspec/specs/product-configuration/spec.md`: none known; the MODIFIED block copies the whole
  requirement with every scenario unchanged.

## Signal tracing

N/A: no signal.

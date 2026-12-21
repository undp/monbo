## Why

`refuse-out-of-range-farm-numbers` added the codes `area_out_of_range` and `production_quantity_out_of_range`, but the closed list of "Coded refusals of the parse route" in `openspec/specs/upload-fields/spec.md` still names only the old codes and says the route "SHALL keep refusing exactly what it refused before", which contradicts the new requirement of the same spec (review of PR #305).

## What Changes

- The closed list of codes names the two new codes and their params.
- The "exactly what it refused before" sentence states the new refusals instead.

## Capabilities

### New Capabilities

### Modified Capabilities

- `upload-fields`: "Coded refusals of the parse route" lists the out-of-range codes.

## Impact

Specs only: `openspec/specs/upload-fields/spec.md` through this delta. No code change.

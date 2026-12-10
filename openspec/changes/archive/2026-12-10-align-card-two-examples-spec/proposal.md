## Why

After `generate-geojson-upload-example`, the live spec `farm-upload` contradicts itself: "Each card has example files" still says card 2 always offers a GeoJSON and a zipped Shapefile, while "Card 2's examples follow the country's fields" says the Shapefile is offered only when it uploads under the country's fields. The code follows the second. Review finding on PR #263 (discussion_r4863893651), option a chosen by @BlancaMunizaga on 2026-12-10.

## What Changes

- "Each card has example files" describes card 2 as the generated GeoJSON plus the static Shapefile only when it uploads, pointing to "Card 2's examples follow the country's fields".

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `farm-upload`: "Each card has example files".

## Non-goals

- Any code change: the behaviour already matches the new text.

## Impact

- `openspec/specs/farm-upload/spec.md` only, through this change's archive.

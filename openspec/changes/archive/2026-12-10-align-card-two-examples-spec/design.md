## Context

`openspec/specs/farm-upload/spec.md`: "Each card has example files" (card 2 = GeoJSON and Shapefile, always) against "Card 2's examples follow the country's fields" (Shapefile only when it uploads), added by `generate-geojson-upload-example`, whose delta didn't modify the first. The code (`apps/web/src/components/page/uploadData/FarmsUploadStep.tsx`, `shapefileExampleUploads`) follows the second.

## Decisions

- Rewrite card 2's line to the generated GeoJSON and the conditional Shapefile, with a pointer to the detailed requirement, and state the general rule ("no card offers an example that doesn't upload"). The detailed rules stay in "Card 2's examples follow the country's fields".

## API contract / Data shape / Cross-stack wiring

N/A: spec text only.

## Signal tracing

N/A.

## Hazards (Step 2b)

- `openspec/specs/farm-upload/spec.md`: a MODIFIED delta replaces the whole requirement, so it must keep both existing scenarios verbatim.

## Risks / Trade-offs

None.

## Why

The client asked for the result comment (`add-result-comments`) to go in every export too, so the
justification is not lost when the results leave Monbo as Excel or GeoJSON (for example to
TRACES). The per-farm "Descargar GeoJSON" link printed in the PDF is the exception: it sends the
farm's GeoJSON to the API inside a URL, and the comment is already printed on the same page.

## What Changes

- The stage 2 Excel export (`step2-results.xlsx`) gets a last column "Comentario" / "Comment" with
  each farm's comment, empty for a farm without one. The column appears only when at least one
  exported farm has a comment, so an export without comments is unchanged.
- The stage 2 GeoJSON export (`step2-results.geojson`) and the report's GeoJSON (`report.geojson`)
  add a "Comentario" / "Comment" property to each feature whose farm has a comment; a feature
  without one has no such property.
- The per-farm GeoJSON link of the PDF never carries the comment.
- An Excel export with comments still uploads as a farms file: the column comes after the
  template's and results' columns and is ignored, like the results.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `results-export`: a new requirement for the comment in the Excel and GeoJSON exports, and its
  absence from the PDF's per-farm GeoJSON link.

## Impact

- Web only (`apps/web`). No API or contract change.
- Files: `utils/resultsExport.ts`, `utils/geojson.ts`, the stage 2 download menu
  (`DownloadPageData.tsx`), the report's download modal (`DownloadFormatModal.tsx`), the `common`
  locales (`es`, `en`), and their tests, plus a guard in `utils/report.test.tsx`.
- Depends on `add-result-comments`; the link guard reads the sheet of `result-comments-in-report`.

## Non-goals

- The stage 1 (validation) exports: comments are written after the analysis.
- A comment property on features without a comment, or an empty Excel column when no farm has one.
- Reading comments back from an uploaded Excel.

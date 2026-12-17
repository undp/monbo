## Context

- `utils/report/assets.ts:6`: `REPORT_COVER_IMAGE = "/images/report/cover.jpg"`; no other code
  reads it.
- `utils/report/sections.tsx:233-243`: the cover's image box holds the `ImagePDF`, the navy shade
  (keeps the white logos legible) and the caption `reportGeneration:coverPage:imageCaption`.
  `:259-263`: the navy block opens with `ID DE ANÁLISIS <ID>` (since #278, bc828840).
- `utils/report/styles.ts:24-53`: `coverImageBox` (46% height), `coverImage` (`objectFit: "cover"`),
  `coverImageShade`, `coverImageCaption` (`:46-53`).
- `locales/{es,en}/reportGeneration.json:91`: `coverPage.imageCaption`.
- `public/images/report/cover.jpg`: 1280×640, 114,788 bytes, progressive JPEG, polygons baked in.
  `public/images/aerial-river-rainforest.jpg`: 900×832, 158,353 bytes, progressive JPEG, no
  polygons; it's the flow header's `FOREST_IMAGE` (`components/page/flow/flowStyles.ts:55`).
- `report.test.tsx:161-170` (Spanish cover text incl. the caption), `:216-221` (English, incl. the
  caption), `:272-293` (the cover's images are exactly `[cover.jpg, monbo-logo-white.png, the UNDP
  logo]`, only `.png`/`.jpg`, and every one exists under `public/`), `:296-301` (`cover.jpg` ≤ 120 KB,
  "every PDF of a ZIP embeds it").
- react-pdf decodes only PNG and JPEG (`report.test.tsx:285`); progressive JPEG already works (the
  current cover is one).
- `/usr/bin/sips` is available (`-c/--cropToHeightWidth`, `--cropOffset`, `-s formatOptions`); no
  ImageMagick. `.gitattributes` sends only rasters (`*.tif`) to LFS, so a ~100 KB JPEG is a normal
  blob, as `cover.jpg` is today.
- The sample reports (`public/files/examples/{es,en}/`) are made by the app itself and must be
  regenerated "whenever the report changes (its cover, sections or layers)"
  (`public/files/examples/README.md:17-19`), without the satellite background and with the GeoJSON
  link to production (same README; done last by `report-cover-analysis-id`, archived 2026-12-11).

## Goals / Non-Goals

**Goals:** a cover photo with no polygons, and no caption that has to excuse it.

**Non-Goals:** a map of the user's farms; other cover elements.

## Decisions

### 1. A new file, cropped from the flow header's photo

`public/images/report/cover-aerial.jpg`: `aerial-river-rainforest.jpg` centre-cropped to 900×450
(2:1, the old cover's ratio), saved as JPEG at the highest quality that stays ≤ 120 KB (start at
80). `REPORT_COVER_IMAGE` points to it and `cover.jpg` is deleted. A new name lets the tests tell
the new photo from the old one. **Rejected:** a flat brand colour (the user chose the photo); a map
of the analysed farms (another feature, and it would cost image calls per report); keeping the
`cover.jpg` name (an untestable swap).

900 px across an A4 width (595 pt) is about 109 dpi: enough for a photo under a navy shade.

### 2. No caption

Delete the caption `Text` (`sections.tsx:240-242`), the `coverImageCaption` style and the
`coverPage.imageCaption` key in both locales. The shade stays (it's for the logos).

### 3. Regenerate the samples in this change, by the documented browser procedure

As in `report-cover-analysis-id`: it needs the running API and web and a browser, so the
orchestrator does it in its own thread, after the coder's groups, before the change's commit.

## Data shape / API contract / cross-stack wiring

N/A: a static asset and the browser-built PDF; no route or model changes.

## Hazards (Step 2b)

| File | Failure mode | Evidence |
|---|---|---|
| `public/images/report/cover-aerial.jpg` (new) | Over 120 KB bloats every PDF of a large report's ZIP; a PNG or WebP breaks react-pdf | `report.test.tsx:285-301` |
| `src/utils/report/assets.ts` | The worker resolves assets by absolute URL; the path must exist under `public/` | `assets.ts:1-4`; `report.test.tsx:286-292` |
| `src/utils/report/sections.tsx` | The cover is pinned by layout tests (title and categories clear of the details row) | `report.test.tsx:186-215`; #278, #231 |
| `src/utils/report/styles.ts` | Removing the caption style must not touch the shade or the box | `styles.ts:24-53` |
| `src/locales/{es,en}/reportGeneration.json` | Deleting the key from one locale fails parity | `locales/locales.test.ts` |
| `public/files/examples/{es,en}/*.pdf` | Regenerated with the satellite background or a local GeoJSON link breaks `sampleReports.test.ts` or Google's terms | `public/files/examples/README.md` |

## Risks / Trade-offs

- [The regenerated samples differ beyond the cover: dates, Monbo version] → expected; they are the
  app's current output.

## Signal tracing

N/A: no signal is introduced.

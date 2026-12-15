Groups 1, 2 and 3 write disjoint files; group 4 runs the app and a browser: the orchestrator does it in its own thread, after groups 1–3, before the change's commit. All paths under `apps/web/`.

## 1. The photo

Files: apps/web/public/images/report/cover-aerial.jpg, apps/web/public/images/report/cover.jpg

Partly manual: whether a photo shows polygons can't be asserted automatically; the coder checks it by viewing the file.

- [x] 1.1 From `apps/web`: `sips -c 450 900 public/images/aerial-river-rainforest.jpg --out public/images/report/cover-aerial.jpg`, then `sips -s format jpeg -s formatOptions 80 public/images/report/cover-aerial.jpg --out public/images/report/cover-aerial.jpg`. Check `sips -g pixelWidth -g pixelHeight` reads 900×450 and the size is ≤ 120 KB (lower `formatOptions` by 5 until it is). View the image and confirm it shows forest and river, with no polygon or line.
- [x] 1.2 `git rm public/images/report/cover.jpg`.

## 2. The cover

Files: apps/web/src/utils/report/assets.ts, apps/web/src/utils/report/sections.tsx, apps/web/src/utils/report/styles.ts, apps/web/src/locales/es/reportGeneration.json, apps/web/src/locales/en/reportGeneration.json

- [x] 2.1 `assets.ts:6`: `export const REPORT_COVER_IMAGE = "/images/report/cover-aerial.jpg";` (exactly).
- [x] 2.2 `sections.tsx:240-242`: delete the caption `Text`. Keep the image and the shade.
- [x] 2.3 `styles.ts:46-53`: delete `coverImageCaption`.
- [x] 2.4 Both `reportGeneration.json:91`: delete `coverPage.imageCaption`.

## 3. Tests

Files: apps/web/src/utils/report.test.tsx

- [x] 3.1 **Fix tripwire** (`report.test.tsx:161-170` and `:216-221`, the Spanish and English cover tests): the cover does not contain "Imagen referencial" nor "Illustrative image" (replace the two `toContain` lines; rename the Spanish test to drop "and the image caption"). Red before 2.2.
  Mutant: `falsify.mjs --file apps/web/src/utils/report/sections.tsx --find '<View style={styles.coverImageShade} />' --replace '<View style={styles.coverImageShade} /><Text>Imagen referencial · Illustrative image</Text>' --test apps/web/src/utils/report.test.tsx`
- [x] 3.2 **Fix tripwire** (`report.test.tsx:272-293`): the cover's images are `["/images/report/cover-aerial.jpg", "/images/report/monbo-logo-white.png", undpLogo]`, and every image exists under `public/` (keeps the existing loop). Red before 2.1 (and before 1.1, the file).
  Mutant: `--file apps/web/src/utils/report/assets.ts --find 'export const REPORT_COVER_IMAGE = "/images/report/cover-aerial.jpg";' --replace 'export const REPORT_COVER_IMAGE = "/images/report/cover.jpg";'`
- [x] 3.3 **Fix tripwire** (`report.test.tsx:296-301`): the file at `path.join(process.cwd(), "public", REPORT_COVER_IMAGE)` is ≤ 120 KB and its JPEG frame header (the SOF0/SOF2 marker, read from the bytes) says 900 wide and 450 high. Red before 1.1/2.1 (today the path is `cover.jpg`, 1280×640).
  Mutant: `--file apps/web/src/utils/report/assets.ts --find 'export const REPORT_COVER_IMAGE = "/images/report/cover-aerial.jpg";' --replace 'export const REPORT_COVER_IMAGE = "/images/aerial-river-rainforest.jpg";'` (the uncropped 900×832 photo, 158 KB)
- [x] 3.4 Run `pnpm exec vitest run src/utils/report.test.tsx src/utils/reportAcceptance.test.tsx src/locales` from `apps/web`, then `pnpm exec tsc --noEmit` and `pnpm run lint`.

## 4. Sample reports (orchestrator, in a browser)

Files: apps/web/public/files/examples/es/ejemplo-reporte.pdf, apps/web/public/files/examples/en/example-report.pdf

Not testable automatically beyond `sampleReports.test.ts`: it needs the running app and a browser. Manual verification is part of the task.

- [x] 4.1 Follow `public/files/examples/README.md` → "Regenerating the sample report" for `es` and `en` (API without the Maps key; web with `NEXT_PUBLIC_MAX_REQUESTS_FOR_SATELLITE_BACKGROUND_AT_DEFORESTATION_IMAGE_GENERATION=1` and `NEXT_PUBLIC_DOWNLOAD_GEOJSON_URL="${SAMPLE_REPORTS_API_URL}/download-geojson"`; Costa Rica, card 1's example, every layer, "Un PDF con todo").
- [x] 4.2 Check each sample: the cover's photo has no polygons and no caption; no farm map has a satellite photo; no page mentions Google Maps.
- [x] 4.3 Run `SAMPLE_REPORTS_API_URL="$(gh variable get SAMPLE_REPORTS_API_URL -R undp/monbo)" pnpm exec vitest run src/components/page/landing/sampleReports.test.ts` from `apps/web`: green, not skipped.

## Must not

- Use a PNG or WebP for the cover, or exceed 120 KB.
- Generate a sample with the satellite background or with a `localhost` GeoJSON link.
- Touch `docs/` (`docs/onboarding.md` names `cover.jpg` and the caption: the documenter updates it).

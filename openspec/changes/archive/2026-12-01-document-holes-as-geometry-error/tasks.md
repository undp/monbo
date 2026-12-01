## 1. In-app documentation

Files: apps/web/src/content/documentation/es/upload.md, apps/web/src/content/documentation/en/upload.md, apps/web/src/content/documentation/es/validation.md, apps/web/src/content/documentation/en/validation.md, apps/web/src/content/documentation/es/calculation.md, apps/web/src/content/documentation/en/calculation.md

- [x] 1.1 `upload.md:22` (es, en): polygons of one or several parts, without holes; a farm with holes (a lagoon, for example) is read but validation marks it as a geometry error and it is not analysed, because TRACES rejects polygons with holes. Link to the validation section (`#validation`).
- [x] 1.2 `validation.md` (es, en): add «**Polígono con huecos:** …» / "**Polygon with holes:** …" to the invalid geometries list, after «Hueco fuera de la finca», saying TRACES doesn't accept polygons with holes.
- [x] 1.3 `calculation.md:88` (es, en): replace the sentence about what a layer marks inside a hole with: a farm with holes is not analysed, it is a geometry error (link `#validation`). Keep the rest of the bullet.
- [x] 1.4 `area.md`: no change (decision 2 of design.md).

## 2. Tests

Files: apps/web/src/utils/documentation.test.ts

- [x] 2.1 Add, under `documentation content`, `lists a polygon with holes as invalid and doesn't accept holes on upload` (fix tripwire, red on the pre-change tree): for `es` and `en` via `readDocumentation`, `validation` contains «Polígono con huecos» / "Polygon with holes", and `upload` does not contain «con o sin» / "with or without". Mutant on the post-change tree: `--find '**Polígono con huecos:**' --replace '**Polígono:**'` in `apps/web/src/content/documentation/es/validation.md`.
- [x] 2.2 Run `pnpm exec vitest run src/utils/documentation.test.ts` from `apps/web`: green, including the 1,400-word cap.

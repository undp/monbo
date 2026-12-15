Every tripwire names its mutant for `falsify.mjs` (`--find` / `--replace`, on the
post-change tree). A **fix tripwire** must be seen red on the pre-change tree before its
fix is applied; a **regression guard** is green pre-change and is falsified by its mutant.
Groups 1 and 2 write disjoint files.

## 1. Brand assets

Files: apps/web/public/images/Logo.svg, apps/web/public/images/Logo-white.svg, apps/web/public/images/pnud-logo-es.png, apps/web/public/images/undp-logo-en.png

- [x] 1.1 In `Logo.svg` and `Logo-white.svg`, delete the six `<path>` elements whose `d` starts with `M106.477`, `M111.917`, `M119.792`, `M123.351`, `M129.116` or `M134.986` (the "By UNDP" glyphs), and change `width="139"` to `width="106"` and `viewBox="0 0 139 30"` to `viewBox="0 0 106 30"` (design D4). Render both with `rsvg-convert` into the session scratchpad and look at them: "Monbo" whole, nothing cut on the right.
- [x] 1.2 Produce `pnud-logo-es.png` and `undp-logo-en.png` (design D1) with a Pillow script kept in the session scratchpad (never committed): open the "Large" source PNG listed in design.md, crop to `(223, 223, 681, 1153)`, resize with Lanczos to 120 px high, keeping the aspect ratio, and save optimized. Check the crop has no white edge.

## 2. Header brand

Files: apps/web/src/components/reusable/Header/HeaderBrand.tsx, apps/web/src/components/reusable/Header/HeaderBrand.test.tsx, apps/web/src/locales/es/common.json, apps/web/src/locales/en/common.json

- [x] 2.1 Fix tripwires first, in `HeaderBrand.test.tsx` (observe them red on the pre-change tree):
  - Spanish, `/polygons-validation`: the link's images are the Monbo logo (`src` contains `Logo.svg`) and the UNDP mark (`src` contains `pnud-logo-es.png`); the link's `textContent` is `""`. Mutant: `--find '"/images/pnud-logo-es.png"' --replace '"/images/undp-logo-en.png"'`.
  - English, `/en`: images `Logo-white.svg` and `undp-logo-en.png`; `textContent` `""`. Mutant: `--find 'i18n.language === "en"' --replace 'i18n.language === "xx"'`.
  - Keep the existing `aria-label` and `href` assertions.
- [x] 2.2 Regression guard, same file: read `public/images/Logo.svg` and `Logo-white.svg` with `node:fs` (path from `process.cwd()`, which is `apps/web` under vitest) and assert each has `viewBox="0 0 106 30"` and no path data starting with `M106.477` (the "B" of "By UNDP"). Mutant (on `apps/web/public/images/Logo.svg`): `--find 'viewBox="0 0 106 30"' --replace 'viewBox="0 0 139 30"'`.
- [x] 2.3 Implement design D2–D4 in `HeaderBrand.tsx`: Monbo `Image` at `height={32} width={113}`; replace the text `Box` with a `next/image` `Image` whose `src` is `i18n.language === "en" ? "/images/undp-logo-en.png" : "/images/pnud-logo-es.png"` (keep those literals: the mutants target them), `alt=""`, `aria-hidden`, `height={40} width={20}`, `sx={{ height: { xs: 32, sm: 40 }, width: "auto" }}`. Update the component's doc comment. Drop the now-unused `useTheme`/`colors` if nothing else uses them.
- [x] 2.4 Remove `header.brandMarkTop` and `header.brandMarkBottom` from `locales/es/common.json` and `locales/en/common.json`; `grep -rn brandMark apps/web/src` returns nothing.
- [x] 2.5 Run `pnpm exec vitest run src/components/reusable/Header src/locales` and `pnpm exec tsc --noEmit` from `apps/web`; run every mutant above with `falsify.mjs` and record that each turns its test red and the tree is restored.
- [ ] 2.6 Manual check (not automatable: layout in a real browser): with `pnpm dev`, open `/` and `/polygons-validation` in both languages at 375 px and 1280 px wide; the header keeps its height (56/64 px) and nothing is hidden under it.

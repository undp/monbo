## Why

The header shows the Monbo logo, which still carries a small "By UNDP" under the
wordmark, next to a hand-drawn "PN/UD" text box. The two read as the same mark twice,
and the text box is not UNDP's official logo. UNDP shared its official vertical logos
in blue, in an English ("UNDP") and a Spanish ("PNUD") version.

## What Changes

- The Monbo logo in the header (`Logo.svg` and `Logo-white.svg`) drops the "By UNDP"
  glyphs and is cropped to the wordmark.
- The text mark "PN/UD" / "UN/DP" is replaced by UNDP's official blue logo, as an
  image: "PNUD" when the page is in Spanish, "UNDP" in English.
- The `brandMarkTop` / `brandMarkBottom` locale keys, no longer used, are removed.

## Capabilities

### New Capabilities

_None._

### Modified Capabilities

- `site-navigation`: the "Header brand" requirement now names the official UNDP logo
  per language and a Monbo logo without "By UNDP".

## Non-goals

- The PDF report's cover keeps `Logo.png` as it is, "By UNDP" included (decided with
  the user on 2026-12-02): it has no UNDP mark beside it.
- No other page, favicon or landing statement ("Desarrollado por el PNUD") changes.
- No SVG version of the UNDP logo: the official vector files are `.ai`/`.eps`/`.pdf`,
  and the header uses a cropped PNG (see design.md).

## Impact

- Web only: `apps/web/src/components/reusable/Header/HeaderBrand.tsx`, its test,
  `apps/web/public/images/` (two SVGs edited, two PNGs added), and
  `apps/web/src/locales/{es,en}/common.json`.
- No API, contract or environment variable changes.

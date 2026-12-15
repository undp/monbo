## Context

`HeaderBrand` (`apps/web/src/components/reusable/Header/HeaderBrand.tsx:11`) renders,
inside one link to the start page:

- the Monbo logo as a `next/image` of `/images/Logo-white.svg` on the start page and
  `/images/Logo.svg` elsewhere, at `height={32} width={148}` (`HeaderBrand.tsx:30-35`);
- a 1 px separator (`HeaderBrand.tsx:36-41`);
- a blue `Box` with the text `common:header:brandMarkTop` / `brandMarkBottom`
  (`HeaderBrand.tsx:42-58`), "PN"/"UD" in Spanish and "UN"/"DP" in English
  (`apps/web/src/locales/es/common.json:17-18`, `en/common.json:17-18`).

Both SVGs are `139×30` with 11 paths. The six whose path data starts at x ≥ 106
(`M106.477`, `M111.917`, `M119.792`, `M123.351`, `M129.116`, `M134.986`) are the
"By UNDP" glyphs. Without them the wordmark ends at x ≈ 105.35 (measured by rendering
it with `rsvg-convert`), so the cropped `viewBox` is `0 0 106 30`.

The user supplied UNDP's official files (blue, vertical: the UN emblem above four
letter squares). The PNG "Large" versions are 904×1376 with a white margin; the blue
block is at `(223, 223)–(681, 1153)`, i.e. 458×930 (aspect ≈ 0.4925). Source files,
outside the repository:

- PNUD: `/Users/tuti/.t3/userdata/attachments/f4979032-fb39-4957-8b04-442648a8556a-efd4b7ea-a38e-42fa-ae05-4f37934327db.png`
- UNDP: `/Users/tuti/.t3/userdata/attachments/f4979032-fb39-4957-8b04-442648a8556a-7c261396-e032-46c5-9760-96f6c91a6f87.png`

The header bar is a MUI `Toolbar` with `padding: "12px 16px"`
(`apps/web/src/components/reusable/Header/index.tsx:27-31`), and the page content is
pushed down by a bare `<Toolbar />` spacer (`HeaderSpacer.tsx:11`) of MUI's default
height (56 px on xs, 64 px from sm up).

## Goals / Non-Goals

**Goals:** the official UNDP logo, per language, without "By UNDP" repeated; the
header keeps its height.

**Non-Goals:** see proposal.md (report cover, landing, favicon, SVG version of the
UNDP logo).

## Decisions

### D1. The UNDP logo as two cropped PNGs

Add `apps/web/public/images/pnud-logo-es.png` and `undp-logo-en.png`: each official
"Large" PNG cropped to its blue block and resized with Lanczos to **120 px high**
(3× the largest display height, for sharp rendering on high-density screens), about
59 px wide. The coder produces them with a throwaway Pillow script kept in the
session scratchpad, never in the repository.

- *Rejected: SVG converted from the official PDF.* Vector would be ideal, but the
  converters (`pdftocairo`, Inkscape, MuPDF) are not installed on this machine, and
  the emblem's detail gives a heavy SVG. A 3× PNG is sharp at the sizes used.
- *Rejected: keep the white margin.* The margin is the logo's clear space; the layout
  already provides it with the link's `gap` and the separator.

### D2. Display height 32 px on xs, 40 px from sm up

The toolbar has 24 px of vertical padding, so a mark taller than 32 px (xs) or 40 px
(sm+) would make the fixed bar taller than the `<Toolbar />` spacer and cover the top
of every page. In the exploration the user agreed to "~52 px" as a starting point;
the header can't hold that without growing, so the plan uses the largest size that
fits. The Image gets `height={40} width={20}` (aspect 0.4925, rounded) and
`sx={{ height: { xs: 32, sm: 40 }, width: "auto" }}`.

- *Rejected: grow the header to fit a 52 px mark.* It would change every page's
  offset (spacer, sticky elements) for a branding tweak.

### D3. Chosen by `i18n.language`, not by a locale key

`HeaderBrand` already reads `i18n.language` (`HeaderBrand.tsx:13`). The source is
`i18n.language === "en" ? "/images/undp-logo-en.png" : "/images/pnud-logo-es.png"`:
Spanish is the default locale, so any non-English language shows "PNUD". The image's
`alt` stays `""` and `aria-hidden`, like today's text mark: the link's `aria-label`
(`common:header:logoLabel`) already says "Monbo, del PNUD" / "Monbo, by UNDP".
The keys `brandMarkTop` / `brandMarkBottom` are removed from both locales.

### D4. Monbo SVGs edited in place

Delete the six "By UNDP" `<path>` elements from `Logo.svg` and `Logo-white.svg` and
change `width="139"` / `viewBox="0 0 139 30"` to `width="106"` / `viewBox="0 0 106 30"`.
The header Image becomes `height={32} width={113}` (32 × 106 / 30, rounded).
`Logo.png` (the report cover, `apps/web/src/utils/report/sections.tsx:107`) is not
touched.

## API contract

N/A: web-only change.

## Hazards (Step 2b)

| File | Failure mode | Evidence |
|---|---|---|
| `components/reusable/Header/HeaderBrand.tsx` | A mark taller than the toolbar's content box makes the fixed header taller than the spacer and hides the top of each page. | `Header/index.tsx:27-31`, `HeaderSpacer.tsx:11`; last touched in #208 |
| `components/reusable/Header/HeaderBrand.test.tsx` | Asserts the link text is "PNUD"/"UNDP"; with an image the text is empty, so the assertions must move to the image. | `HeaderBrand.test.tsx:30,40` |
| `public/images/Logo.svg`, `Logo-white.svg` | Removing the wrong path breaks the wordmark; the six glyph paths are identified by their start x ≥ 106. | path list above |
| `locales/{es,en}/common.json` | Removing a key from one locale only fails translation parity. | `src/locales/locales.test.ts` (CLAUDE.md, Testing) |
| `public/images/*.png` (new) | None known. | — |

## Signal tracing

N/A: the change introduces no signal.

## Risks / Trade-offs

- [The UNDP brand manual may set a larger minimum size] → No manual was supplied; the
  size is the largest the header holds. Changing it later is one `sx` value.
- [PNG instead of vector] → 3× resolution covers current screens.

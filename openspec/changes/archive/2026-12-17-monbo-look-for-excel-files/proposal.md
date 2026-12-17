## Why

The Excel template is the first Monbo file a user opens, and its colors aren't Monbo's: it keeps the blues, the black grid and the pale gray example of the static files it replaced. The example row's text has a contrast of 2.85:1 on white, hard to read. The results downloads have no colors at all, so the files of one flow look like they come from different places.

## What Changes

- The templates of every country, and their Excel examples, use Monbo's colors: blue over the mandatory columns, a light tint over the optional ones and the headers, ink texts, a readable example row and light borders.
- A mandatory column now stands out from an optional one. Today row 1 is the same blue over both.
- The Excel downloads of the validation and of the analysis take the same look.

It is one base look for every user and country. What a template contains still follows its country's fields.

## Non-goals

- A generic template that doesn't depend on a country. A country can require columns a generic one wouldn't have, and the download asks for the country since #290.
- The PDF report. The user left it out.
- The web's own screens, which took the palette in 2.1.0.
- Any change of content: headers, examples, order, marks, date format, file names.
- A logo, frozen rows, dropdowns or an instructions sheet.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `interface-style`: a new requirement, one look for every Excel file.

## Impact

Web only: a new `utils/excelLook.ts`, `utils/uploadTemplate.ts` and `utils/excel.ts`, with their tests. The reader isn't touched.

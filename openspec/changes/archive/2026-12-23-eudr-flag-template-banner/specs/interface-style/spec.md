## MODIFIED Requirements

### Requirement: Monbo's Excel files share one look

Every Excel file the web makes SHALL look the same, for every country and in both languages: the
upload templates of methods 1 and 3, their Excel examples, and the Excel downloads of the validation
results and of the analysis results. Its colors SHALL be Monbo's shared ones (see "Components inherit
Monbo's colors"), read from where the web defines them, not written again:

- Row 1 (the mandatory marks) SHALL be Monbo's blue over every column, with white text, the columns
  only an export has included. The "OBLIGATORIO" / "MANDATORY" text SHALL be what tells a mandatory
  column from any other.
- Row 2 (the headers) SHALL be the light blue tint with bold text in Monbo's ink, the columns only an
  export has included. A header longer than its column SHALL wrap, not be cut.
- In the upload templates and their Excel examples, the header of a column marked for the EUDR SHALL
  instead be Monbo's light leaf green (`leafLight`) with bold text in the color made for it
  (`onLeafLight`), so the EUDR columns stand out. The results downloads SHALL NOT mark the EUDR
  columns: their rows 1 and 2 stay as above.
- Row 3 (the example) SHALL be the page background's color with italic text in Monbo's secondary text
  color.
- The borders SHALL be thin, in the fields' border color, down to row 940 in a template or an
  example, and to the last farm in a download.

Each text color SHALL have at least 4.5:1 contrast against its fill. The look SHALL NOT change any
cell's value, its column, its row or a date column's text format, so every file reads the same when it
is uploaded.

#### Scenario: A country's template

- **WHEN** the user downloads CO's template for method 1 in Spanish
- **THEN** "OBLIGATORIO · EUDR" over "Nombre productor" is white on Monbo's blue (`#0D64A0`), the cell over
  "Región" is empty on the same blue, the headers not marked for the EUDR ("Región", "Superficie [hectáreas]")
  are ink on the light blue tint (`#E8F1FA`), the EUDR headers ("Nombre productor", "Fecha producción",
  "Cantidad producción") are `#06301F` on `#5CC08A`, with "Unidad cantidad producción" whole in two lines,
  and the example row is muted on `#F6FAF8`

#### Scenario: A country that requires a custom field

- **WHEN** CO requires "Certificación RFA", not marked for the EUDR, and its template is downloaded
- **THEN** the cell over "Certificación RFA" reads "OBLIGATORIO" in white on blue, as the other
  mandatory columns, and its header is on the light blue tint

#### Scenario: The analysis results in Excel

- **WHEN** the user downloads the analysis results in Excel
- **THEN** rows 1 to 3 look like the template's without the EUDR marks: no "EUDR" in row 1 and every
  header on the light blue tint; the layers' result columns have the blue in row 1 and the tint in
  row 2, and each farm's row has the thin borders

#### Scenario: Uploading a file with the new look

- **WHEN** a filled template, an Excel example or an Excel download with this look is uploaded
- **THEN** its farms are read with the same values as from a file with the earlier look

## Context

`styleSheetCell(cell, row, mandatory)` chose row 1's fill by `mandatory`, and `generateExcel` worked it out from the texts of row 1.

## Decisions

- **D1. One fill for row 1.** `styleSheetCell` drops `mandatory`, and `generateExcel` the code that computed it. The blue stays because the marks are white.
- **D2. Rows 2 and 3 of a template share one alignment:** centered vertically, with wrapped text and no horizontal alignment. Row 2 is 36.75 points high, enough for two lines of Arial 12. The downloads already wrap.

## Risks

None known: values, columns, rows and number formats stay.

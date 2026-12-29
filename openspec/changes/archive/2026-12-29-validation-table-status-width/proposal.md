## Why

Since `relax-core-upload-fields`, the validation results table hides Cultivo and Producción when no farm has them. The status column has no width of its own (`ValidationResultsTable.tsx:55-56`: only Productor and Estado share the leftover width), so without those two columns the row splits its free space between Productor and Estado: Productor becomes very wide, Área, Tipo and Estado sit in the middle and a wide empty band opens after Estado. The user reported it on the frontera agrícola report of the B demo ("la tabla queda con las columnas raras"). It happens in every variant built on this branch: any validation without crop and production data.

## What Changes

- The Estado column becomes as wide as its content, like ID, Área and Tipo. Productor (and Cultivo, when shown) take the leftover width, so Área, Tipo and Estado sit together at the right edge and nothing is left empty after Estado.

## Non-goals

- The upload list (`FarmRowsTable`) and the territorial analysis table: they lay out evenly without the two columns (checked on the B demo).
- The phone cards, the columns themselves, their order, sorting and filters.

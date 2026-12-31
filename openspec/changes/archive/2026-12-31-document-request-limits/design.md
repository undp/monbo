## Context

- The help page is markdown per section and language under
  `apps/web/src/content/documentation/{es,en}/` (`upload.md`, `validation.md`, …), read
  by `apps/web/src/utils/documentationContent.ts` and tested by
  `apps/web/src/utils/documentation.test.ts` (`readDocumentation`, line 16).
- The upload section's "More detail" ends with a **Límites** / **Limits** paragraph
  (`es/upload.md:53`, `en/upload.md:53`), inside the `:::details` block that starts at
  line 39.
- The validation section's first details block is "Más detalle: estados y nuevas
  cargas" (`es/validation.md:15-25`).
- The spec caps the Spanish page at 1,400 words with every "More detail" closed
  (`openspec/specs/methodology-documentation/spec.md`, "The upload section explains how
  farms come in"). The new text goes inside "More detail", so it does not count.
- The Spanish page calls the unit "parcela", never "finca" (`documentation.test.ts`,
  "calls the unit \"parcela\"").

## Decisions

### D1. Texts

Upload, appended to the **Límites** paragraph:

- es: «Cada carga admite hasta 5.000 parcelas, y cada parcela hasta 10.000 ha,
  50.000 vértices y 50 km de lado a lado. Una parcela más grande se rechaza y el aviso
  dice cuál.»
- en: "Each upload takes up to 5,000 farms, and each farm up to 10,000 ha, 50,000
  vertices and 50 km from side to side. A larger farm is refused, and the notice says
  which one."

Validation, appended to "Más detalle: estados y nuevas cargas" / its English twin:

- es: «Si hay demasiadas parcelas encimadas en un mismo lugar, la validación no se hace
  y el aviso pide revisar si hay parcelas repetidas.»
- en: "If too many farms are stacked on the same place, the validation does not run, and
  the notice asks you to check for repeated farms."

### D2. No numbers for the overlap limit

The overlap limit counts pairs of bounding boxes, which a user can't check. The text
names the situation and what to do.

## API contract / Data shape / Signal tracing

N/A: documentation only, no code and no signal.

## Hazards

| File | Failure mode | Evidence |
|---|---|---|
| `es/upload.md`, `en/upload.md` | Text outside the details block pushes the page over its word cap. | methodology-documentation spec |
| `es/validation.md`, `en/validation.md` | "finca" instead of "parcela" fails the test. | `documentation.test.ts` |
| `apps/web/src/utils/documentation.test.ts` | None known. | — |

## Risks / Trade-offs

None.

## Migration

None.

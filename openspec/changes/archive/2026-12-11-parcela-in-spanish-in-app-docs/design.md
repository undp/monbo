## Context

The in-app methodology page renders Markdown from `src/content/documentation/<lang>/`
(seven sections, the same file names in `es` and `en`), read by `readDocumentation`
(`src/utils/documentationContent.ts:13`). `src/utils/documentation.test.ts` already tests
the sections' structure, placeholders and blocks.

Mentions of "finca"/"fincas" in `es/` (`grep -ci finca`): `categories.md` 9,
`area.md` 4, `calculation.md` 17, `validation.md` 25, `limits.md` 2, `upload.md` 11.
They are the common noun, with feminine articles ("la", "una", "las", "cada", "mi",
"misma"), and in link texts to sections ("[… de las fincas](#upload)") whose anchors are
section ids, not words.

`limits.md:17` also says "El ID del análisis"; `report-cover-analysis-id` changes it.

## Goals / Non-Goals

**Goals:** the Spanish documentation says "parcela", and quotes the interface as it now
reads.

**Non-Goals:** English documentation, anchors and section ids, `docs/`, any rewording
beyond the noun.

## Decisions

### 1. The same swap as the interface

`finca` → `parcela`, `fincas` → `parcelas`, with matching case, whole words only. Quoted
interface texts become the new strings automatically, since the interface changed by the
same swap. Anchors (`#upload`, `#area`) are untouched.

### 2. A guard test next to the existing documentation tests

A new `it` in `documentation.test.ts` reads every Spanish section and expects none to
match `/\bfincas?\b/i`. **Rejected:** folding it into `locales.test.ts`: the documentation
is not a locale, and its tests already live in `documentation.test.ts`.

## Data shape / API contract / cross-stack wiring

N/A: content only.

## Hazards (Step 2b)

| File | Failure mode | Evidence |
|---|---|---|
| `src/content/documentation/es/*.md` | Swapping inside a directive or a link target breaks a block or an anchor | `remarkDocumentationBlocks.ts`; anchors like `(#upload)` in `area.md:17`, `validation.md:9` |
| `src/content/documentation/es/limits.md` | Also edited by `report-cover-analysis-id` (line 17); the two edits must not collide | `limits.md:17` |
| `src/utils/documentation.test.ts` | Existing structure tests must stay green | file |

## Risks / Trade-offs

- [None of note] → a text-only change guarded by a test.

## Signal tracing

N/A: no signal is introduced.

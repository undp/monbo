## Context

A farm's class in a category is computed by one function, `classifyFarmInCategory`
(`apps/web/src/utils/layerResults.ts:160-169`):

```ts
if (classes.includes("flagged")) return "flagged";
if (classes.length === 0 || classes.includes("unknown")) return "unknown";
return "ok";
```

Its callers after `simplify-territorial-results-summary`:

- **PDF farm sheet:** `utils/report/sections.tsx:413-416` computes the category class and the
  "N de M categorías sin observaciones" count. `:548-556` picks the card label: the ok or flagged
  label, "No evaluable" when the class is `unknown` and every `unknown` layer is not assessable
  (`onlyNotAssessable`, `:379-384`), otherwise "Sin dato".
- **`farmCategoryResults`:** `utils/farmCategoryResults.ts:64-68` feeds the report page's farm-list
  icons, `components/page/reportGeneration/ReportFarmList.tsx:36-47`.

A layer is `unknown` when its value is `null`, its category is missing, or the farm is smaller than
one pixel (`classifyResult`, `layerResults.ts:88-102`).

The client decided that a layer without data must not hide the `ok` of the other layers of the same
category.

## Goals / Non-Goals

**Goals:**

- A farm's class in a category is:
  - `flagged` if any layer flags it;
  - else `ok` if any layer is `ok`;
  - else `unknown`.
- Every caller follows it, through the single function.
- Every test whose meaning changes is updated deliberately and named in the PR, the EUDR acceptance
  cases included.

**Non-Goals:**

- Per-layer classification (`classifyResult`), thresholds, polarity, ratios, the not-assessable
  rule, the API, the regression fixtures and the numeric baseline.
- The stage 2 table and its per-layer counters. They are per layer, so the rule doesn't reach them.
- The Excel and GeoJSON exports. They don't call `classifyFarmInCategory`: a `grep` in this run
  finds it only in `layerResults.ts`, `farmCategoryResults.ts`, `report/sections.tsx` and their
  tests.
- Wording a category card to say how many of its layers answered (for example "según 2 de 3
  capas"). The per-layer rows under the card already show which layer had no data.

## Decisions

1. **Change the rule in `classifyFarmInCategory` only.** The new body is exactly this, so that the
   tripwire mutants in `tasks.md` apply:

   ```ts
   export const classifyFarmInCategory = (classes: ResultClass[]): ResultClass => {
     if (classes.includes("flagged")) return "flagged";
     if (classes.includes("ok")) return "ok";
     return "unknown";
   };
   ```

   An empty list is still `unknown`. Rejected alternative: a per-caller rule. It would let the
   report and the farm list disagree.
2. **Not assessable counts as `unknown`, so it no longer hides a finer `ok` layer.** This follows the
   user's rule as stated ("solo si son puros sin dato queda sin dato"). "No evaluable" stays only
   for a category whose layers are all `unknown` and all not assessable, which is
   `onlyNotAssessable`, unchanged. This flips `report.test.tsx:607-618` ("keeps a finer layer
   assessable next to a coarse one that is not") from "NO EVALUABLE" to the ok label.
3. **Update the acceptance expectations, not the fixtures.** F05 and F06 with GFW, TMF and IDEAM
   change from "SIN DATO" to "SIN PÉRDIDA DETECTADA" (`utils/reportAcceptance.test.tsx:146-147`).
   The regression results are unchanged.
4. **Comments follow the rule.** "Worst class" or "worst result" no longer describes `ok` beating
   `unknown`, so these comments say "the category's class (see classifyFarmInCategory)" instead:
   - `farmCategoryResults.ts:24,30`;
   - `ReportFarmList.tsx:37,176`;
   - the test titles at `farmCategoryResults.test.ts:28` and `ReportPageContent.test.tsx:175`.

### Tests whose meaning changes (all deliberate)

| Test | Today | After |
|---|---|---|
| `layerResults.test.ts:231-234` | `["ok","unknown"]` → `unknown` | → `ok` |
| `farmCategoryResults.test.ts:37-41` (GFW 0, TMF null, the other category's layer 1) | Deforestación `unknown` | `ok` |
| `report.test.tsx:430-440` (F01: GFW 0, TMF null, RUNAP 0, UPRA flagged) | "1 de 3 categorías sin observaciones" | "2 de 3 …" |
| `report.test.tsx:452-457` (F01) | "Deforestación SIN DATO" | "Deforestación LIBRE DE DEFORESTACIÓN"; the TMF row is still "SIN DATO" |
| `report.test.tsx:607-618` (GFW 30 m not assessable, TMF 10 m `0`) | "Deforestación NO EVALUABLE" | "Deforestación LIBRE DE DEFORESTACIÓN"; the GFW row is still "NO EVALUABLE A 30 M" |
| `ReportPageContent.test.tsx:182-185` (F02: GFW ok, TMF none) | "Deforestación: Sin dato. …" | "Deforestación: Libre de deforestación. GFW Libre de deforestación, TMF Sin dato" |
| `reportAcceptance.test.tsx:146-147` (F05, F06, set A) | "SIN DATO" | "SIN PÉRDIDA DETECTADA" |

These stay as they are, because every layer is `unknown`:

- `report.test.tsx:620-625`;
- `report.test.tsx:459-463`;
- `farmCategoryResults.test.ts:44-49`;
- `ReportPageContent.test.tsx:208-228`;
- `reportAcceptance.test.tsx:148,150` (F07, F09).

### Data shape, API contract, cross-stack wiring

- **Data shape:** N/A. `ResultClass` and `FarmCategoryResult` are unchanged.
- **API contract:** N/A. The rule is web-only. The API returns per-layer values.
- **Cross-stack wiring:** N/A for the same reason.

### Signal tracing

N/A. No new signal. The category class is an existing value whose rule changes. Its consumers, the
PDF card and the farm-list icon, are listed above.

### Hazards (Step 2b)

| File | Failure mode | Evidence |
|---|---|---|
| `utils/layerResults.ts` | Dropping the empty-list case: `[]` must stay `unknown`, which the new body does by falling through. | `layerResults.test.ts:233` |
| `utils/report/sections.tsx` (behaviour only, no edit) | The "No evaluable" label relies on the class being `unknown` first. With `ok` winning, a category with a not-assessable layer and an `ok` layer now reads ok, which is intended. | `sections.tsx:379-384,548-556`; #223 (`f0e20e47`) |
| `utils/reportAcceptance.test.tsx` | `CLAUDE.md` § Testing: updating an acceptance case is allowed only when the meaning truly changes. The PR must say so. Regenerating the fixtures is never the fix. | `CLAUDE.md` § Testing; #225 (`4bf6456a`) |
| `utils/report.test.tsx` | Other assertions may depend on the old rule through "N de M categorías". The coder runs the whole file and treats any other red as a `PLAN CONFLICT:` unless it is an `ok` + `unknown` mix with no `flagged`. | `report.test.tsx:439,462,818-819` |
| `components/page/reportGeneration/ReportPageContent.test.tsx` | The accessible-name regex encodes the class text, so it must match the new "Libre de deforestación" exactly. | `:182-185` |
| `utils/farmCategoryResults.ts`, `components/page/reportGeneration/ReportFarmList.tsx` | Comment-only edits. No known hazard. | — |

## Risks / Trade-offs

- [A "Sin pérdida detectada" can now rest on fewer layers than were analysed] → Each layer's row on
  the farm sheet still shows "Sin dato" or "No evaluable", so the evidence stays traceable. This is
  the product owner's decision from 2026-12-07.
- [Hidden consumers of the old rule] → `grep` in this run found only the two callers above, plus the
  two summaries that `simplify-territorial-results-summary` deletes.

## Migration Plan

None. Reports are generated in the browser on demand, so no stored report changes. The rollback is
a revert.

## Open Questions

None.

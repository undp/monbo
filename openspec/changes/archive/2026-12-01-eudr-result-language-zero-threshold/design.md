## Context

- The web flags a result when `100 × finding > threshold`, with a few-ULP tolerance
  (`apps/web/src/utils/layerResults.ts:40-72`). The spec already pins threshold 0: `0` is `ok` and
  `0.000001` is `flagged` (`openspec/specs/result-classification/spec.md`, "Threshold of zero"). The
  percentage formatting also handles 0: a finding above 0 that rounds to 0 reads "< 0,1 %"
  (`apps/web/src/utils/numbers.ts:205-208`). So 0 needs no web code change.
- A category's threshold is its own `threshold_percentage` or, when `null`, the global
  `DEFORESTATION_THRESHOLD_PERCENTAGE` (`apps/api/app/modules/maps/helpers.py:85-99`). That variable
  comes from `var.deforestation_threshold_percentage` (`infra/terraform/apps/api.tf:108-111`), set to
  2 in `envs/dev.tfvars:13` and `envs/prod.tfvars:14`, default 1 in `variables.tf:79-83`, and 1 in
  `apps/api/.env.template:4`. The Terraform test sets 2 (`tests/apps.tftest.hcl:60`) and asserts the
  API env carries `DEFORESTATION_THRESHOLD_PERCENTAGE=2` (`:194-204`).
- The built-in category is `DEFAULT_CATEGORY` (`apps/api/app/modules/layers/categories.py:153-170`),
  with ok "Libre de deforestación" / "Deforestation-free" and flagged "Con deforestación" / "With
  deforestation" (`:163-166`). `effective_categories` adds it only when the country's file doesn't
  define `deforestation` (`:173-182`); a stored one is used entirely
  (`openspec/specs/layer-categories/spec.md`, "Built-in deforestation category").
- Seeding a share runs `migrate_countries`, which writes `[DEFAULT_CATEGORY]` as each country's
  `categories.json` (`apps/api/app/modules/layers/migrate_countries.py:9-12,137`). So every seeded
  country stores the old labels, and the code change alone does not reach dev or prod.
- Live check, 2026-12-01, public `GET /categories`:
  - dev (`monbo-api.kindisland-03fae591…`, API 2.0.1 from `dev`): CO, CR and EC return
    `deforestation` with the old labels and `thresholdPercentage: 2.0`. CO also returns
    `frontera_agricola` (`required`, `temporal: false`) with `thresholdPercentage: 2.0`, i.e. with no
    threshold of its own.
  - prod (`monbo-api.orangerock-ea3c2f53…`, API 2.0.1 from `main`): `/categories` answers 404; the
    categories feature is not released there yet. Whether prod's share already holds
    `categories.json` files can't be read without Azure access (the `az` session had expired).
- The admin can edit the built-in category's labels per country and stores it
  (`apps/api/app/modules/admin/categories.py:233-283`).

## Goals / Non-Goals

**Goals:**

- Deployed environments flag any loss above 0 in any deforestation layer.
- No result reads "libre de deforestación" / "deforestation-free" or "con deforestación" anywhere
  the code or the user documentation writes it.

**Non-Goals:**

- The per-farm verdict and the report's text (change `plot-verdict-report`).
- An automatic rewrite of stored categories.
- `docs/` pages (the documenter writes them over the settled batch: `docs/excel_integration:58`,
  `docs/onboarding.md:295`, `docs/maps.md:189`, `apps/api/README.md:253` mention the old labels or
  threshold).

## Decisions

1. **Labels.** ok: "Sin pérdida detectada" / "No loss detected"; flagged: "Requiere verificación" /
   "Requires verification". Both fit the 60-character limit of `result_labels`. "Sin pérdida
   detectada" is the static label; the sentence with layers and period ("Sin pérdida detectada en
   GFW, TMF, 2021–2023") is composed by the report in `plot-verdict-report`, because a category
   label is per category and can't name a farm's layers.
   - Rejected: keep "Libre de deforestación" in the stage 2 views and change only the report. The
     same label is the data source for the table, the map, the exports and the report
     (`openspec/specs/result-classification/spec.md`, "Every view uses the classification"); splitting
     it would print two verdicts for one result.
2. **Threshold 0 everywhere it is set**: both tfvars, the variable's default, the test, and
   `.env.template`. The Terraform test asserts `DEFORESTATION_THRESHOLD_PERCENTAGE=0` reaches the API
   (Terraform renders `tostring(0)` as `"0"`, which `_percentage` reads as 0,
   `apps/api/app/config/env.py:19-30`).
   - Rejected: keep the global at 2 and give the stored `deforestation` categories
     `threshold_percentage: 0`. It leaves the default deployment saying "free" at 1.9 %, and every new
     country would have to remember it.
3. **Stored categories on the shares are a manual step, through the admin** (A1, decided by the user at Puerta 1, 2026-12-01):
   for each country of dev now, and of prod when release 2.1.0
   ships, open `/admin` → categories → "Deforestación" and set the four label texts. The PR lists it
   under "Pasos manuales". In prod, the step applies only if the share holds `categories.json`.
   - Rejected: a one-off rewrite script in `tools/layers-ops`. Six edits by hand don't pay for a
     script that has to tell an operator-edited label from the old built-in one.
   - Rejected: make the API override the labels of a stored `deforestation`. It contradicts the
     spec ("the stored definition SHALL be used instead, entirely").
4. **Categories without their own threshold** (A2, decided by the user at Puerta 1, 2026-12-01): they follow the global to 0, as the
   spec says. For dev's CO `frontera_agricola`, the manual step sets its `threshold_percentage` to 2
   in the admin, so its behaviour doesn't change by accident. (`required` polarity: at 0 any farm
   not fully inside the frontier would be flagged, edge pixels included.)

## Risks / Trade-offs

- [Release order] The new wording with the old 2 % would print "Sin pérdida detectada" at 1.9 %
  loss. → Both ride the same PR and the same release (tren 1, 2.1.0); Terraform applies the
  threshold on the same deploy that ships the labels.
- [Stored labels] Until the manual step runs, dev keeps "Libre de deforestación" while the threshold
  is already 0. → Listed in "Pasos manuales"; EUDR-13's acceptance table re-checks it.
- [Inherited threshold] Any category without its own threshold moves to 0. → Decision A2 and the
  manual step for `frontera_agricola`.
- [Rollback] Rolling the API back restores the old built-in labels only for countries without a
  stored `deforestation`; stored ones keep whatever the admin wrote. Acceptable: labels are text.

## Migration Plan

1. Merge into `feat/eudr-report`; the integration PR into `dev` deploys dev with threshold 0.
2. Manual, dev: in `/admin`, for CO, CR and EC, set the `deforestation` labels; for CO, set
   `frontera_agricola`'s threshold to 2.
3. Release 2.1.0 to `main` deploys prod with threshold 0; then the same admin step in prod, for each
   country whose admin lists "Deforestación" as stored.

Rollback: revert the tfvars and redeploy; the labels are data and can be edited back in the admin.

## Hazards (Step 2b)

| File | Failure mode | Evidence |
|---|---|---|
| `apps/api/app/modules/layers/categories.py` | Changing `DEFAULT_CATEGORY` does not reach seeded shares, which store a copy | `migrate_countries.py:137`; live `GET /categories` in dev |
| `apps/api/tests/modules/layers/test_categories.py` | Pins the old labels | `:431-432` |
| `infra/terraform/apps/envs/{dev,prod}.tfvars` | A wrong value reaches prod on the next release with no review of the env | `api.tf:108-111` |
| `infra/terraform/apps/variables.tf` | No known hazard | — |
| `infra/terraform/apps/tests/apps.tftest.hcl` | Pins 2 in both the input and the assertion; must change together | `:60`, `:199` |
| `apps/api/.env.template` | No known hazard (template only) | — |
| `apps/web/src/content/documentation/{es,en}/*.md` | `MethodologyDocument.test.tsx` renders these pages; a test may pin a sentence | `apps/web/src/components/page/documentation/MethodologyDocument.test.tsx` |

## Signal tracing

The flagged label "Requiere verificación" is a signal for the operator.

- **Emitter:** the API's category (`resultLabels.flagged`), picked by the web's `classifyResult`.
- **Consumer:** the operator reading stage 2, the exports or the report, who must verify the farm.
- **State change:** none in the app; the class (`flagged`) is unchanged, only its text.
- **External record:** the PDF report and the exports the operator keeps as evidence.

## API contract / data shape

N/A: no route, model or field changes; only the values of `resultLabels` of one category and an
environment variable.

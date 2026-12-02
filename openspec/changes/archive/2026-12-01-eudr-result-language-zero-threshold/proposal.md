## Why

A deforestation result that is not flagged reads "Libre de deforestación" / "Deforestation-free"
(`apps/api/app/modules/layers/categories.py:164`), which is a risk conclusion that the EUDR leaves to
the operator (Reg. 2023/1115, art. 2(26) and 4(3)). The report can only state what it did not detect.
On top of that, dev and prod flag deforestation only above 2 % (`infra/terraform/apps/envs/dev.tfvars:13`,
`prod.tfvars:14`), so a farm with 1.9 % loss is still printed as free. Decision D3 of undp/monbo#192
lowers the threshold to 0 %: any loss in any layer requires verification. This is unit EUDR-5
(undp/monbo#197), adjustments A5 and A6 of the source document.

## What Changes

- The deployed deforestation threshold goes from 2 % to 0 %: `dev.tfvars`, `prod.tfvars`, the
  default of `deforestation_threshold_percentage` in `infra/terraform/apps/variables.tf`, its
  Terraform test, and `apps/api/.env.template`.
- The built-in `deforestation` category's result labels become "Sin pérdida detectada" / "No loss
  detected" (ok) and "Requiere verificación" / "Requires verification" (flagged).
- The user documentation (`apps/web/src/content/documentation/{es,en}/{calculation,categories}.md`)
  stops calling a result "libre de deforestación" / "with deforestation", uses the new labels and
  says that the result is a technical finding whose risk conclusion belongs to the operator.
- The countries that already store a `deforestation` category in their `categories.json` keep their
  stored labels (the spec says a stored definition wins entirely). Updating them on the dev and
  prod shares is a manual step of the PR, through the admin.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `layer-categories`: the built-in `deforestation` category's result labels change.
- `product-configuration`: the deployed environments set the deforestation threshold to 0.
- `methodology-documentation`: the categories section uses the new labels and states that the
  result is a technical finding, not a risk conclusion.

## Impact

- API: `apps/api/app/modules/layers/categories.py` (`DEFAULT_CATEGORY`), its tests. No contract
  change: the labels are data inside an existing field, so `openapi.json` and `schema.d.ts` stay.
- Infra: `infra/terraform/apps/{variables.tf,envs/dev.tfvars,envs/prod.tfvars,tests/apps.tftest.hcl}`.
  Applying it changes the API's `DEFORESTATION_THRESHOLD_PERCENTAGE` env var on the next deploy.
- Every category without its own `threshold_percentage` inherits the global threshold
  (`apps/api/app/modules/maps/helpers.py:89-99`), so it also moves to 0. In dev that includes CO's
  `frontera_agricola` (`GET /categories?country=CO` returns `thresholdPercentage: 2.0` for it on
  2026-12-01, i.e. no threshold of its own).
- Web: only the documentation Markdown. The labels reach every screen, export and the report from
  `GET /categories`.
- Shares: dev's CO, CR and EC store `deforestation` with the old labels (seeded by
  `apps/api/app/modules/layers/migrate_countries.py:137`, which writes `DEFAULT_CATEGORY`).

## Non-goals

- The per-farm verdict and the report's wording: change `plot-verdict-report`.
- Farms smaller than a pixel: EUDR-6 (undp/monbo#198).
- Any change to the ratio, the masking or the numeric baseline.
- Rewriting stored categories automatically on the shares.

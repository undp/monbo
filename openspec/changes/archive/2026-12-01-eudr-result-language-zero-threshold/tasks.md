## 1. Threshold 0 in the deployments

Globs: infra/terraform/apps/variables.tf, infra/terraform/apps/envs/dev.tfvars, infra/terraform/apps/envs/prod.tfvars, infra/terraform/apps/tests/apps.tftest.hcl, apps/api/.env.template

Disjoint from groups 2 and 3.

- [x] 1.1 Set `deforestation_threshold_percentage = 0` in `envs/dev.tfvars` and `envs/prod.tfvars`, and `default = 0` in `variables.tf` (keep `terraform fmt` alignment). Update the variable's description to say 0 flags any loss.
- [x] 1.2 Set `DEFORESTATION_THRESHOLD_PERCENTAGE=0` in `apps/api/.env.template`. Leave `OVERLAP_THRESHOLD_PERCENTAGE` as it is.
- [x] 1.3 Test (fix tripwire): in `tests/apps.tftest.hcl`, remove `deforestation_threshold_percentage = 2` from the file-level `variables` block, so the runs use the variable's default, and make `api_owns_the_thresholds` assert `DEFORESTATION_THRESHOLD_PERCENTAGE=0`. Done when `terraform test` passes in CI. Minimal mutant: `--find "default     = 0" --replace "default     = 2"` scoped to the `deforestation_threshold_percentage` block of `infra/terraform/apps/variables.tf` (the coder picks the exact unique string after 1.1).
- [x] 1.4 Per-task escape hatch: CI's `terraform test` does not load `envs/*.tfvars`, so the tfvars values can't be pinned by an automated test. Done-condition, by reading: `grep -n "deforestation_threshold_percentage" infra/terraform/apps/envs/*.tfvars` prints `= 0` for both files.

## 2. Built-in labels in the API

Globs: apps/api/app/modules/layers/categories.py, apps/api/tests/modules/layers/test_categories.py

Disjoint from groups 1 and 3.

- [x] 2.1 In `DEFAULT_CATEGORY` (`categories.py`), set `ok` to "Sin pérdida detectada" / "No loss detected" and `flagged` to "Requiere verificación" / "Requires verification". Nothing else changes.
- [x] 2.2 Test (fix tripwire): update the test around `test_categories.py:431-432` and add `test_builtin_deforestation_labels_state_what_was_detected`, which calls `GET /categories?country=CO` with no `categories.json` and asserts the four new texts. Observe it red on the pre-change tree. Minimal mutant: `--find "Sin pérdida detectada" --replace "Libre de deforestación"` on `apps/api/app/modules/layers/categories.py`.
- [x] 2.3 Test (regression guard): add `test_stored_deforestation_labels_win`, where CO's `categories.json` stores `deforestation` with ok "Libre de deforestación", and `GET /categories?country=CO` returns that stored text. Minimal mutant: in `effective_categories`, `--find "if DEFAULT_CATEGORY_ID in defined:" --replace "if False:"` on `apps/api/app/modules/layers/categories.py`.
- [x] 2.4 Check that no other API test pins the old labels (`grep -rn "Libre de deforestación\|Deforestation-free" apps/api`), and update any that does.

## 3. User documentation

Globs: apps/web/src/content/documentation/es/calculation.md, apps/web/src/content/documentation/en/calculation.md, apps/web/src/content/documentation/es/categories.md, apps/web/src/content/documentation/en/categories.md, apps/web/src/components/page/documentation/MethodologyDocument.test.tsx

Disjoint from groups 1 and 2.

- [x] 3.1 `calculation.md` (es, en), line 29: a farm above the threshold "se muestra como «Requiere verificación»" / "is shown as \"Requires verification\""; at the threshold or below, "como «Sin pérdida detectada»" / "as \"No loss detected\"". No "libre de deforestación", "deforestation-free" or "con deforestación" left.
- [x] 3.2 `categories.md` (es, en), line 16: the example label becomes "Sin pérdida detectada" / "No loss detected", and one added sentence states that the result is a technical finding about what the layers detected in their period, and that concluding the risk is negligible belongs to the operator (EUDR art. 2(26) and 4(3) are not cited by number in the user page).
- [x] 3.3 Test (fix tripwire): in `MethodologyDocument.test.tsx`, a test that renders the documentation in `es` and in `en` and asserts the text contains neither "libre de deforestación" nor "deforestation-free" (case-insensitive), and contains the operator sentence of 3.2. Observe it red pre-change. Minimal mutant: `--find "Sin pérdida detectada" --replace "Libre de deforestación"` on `apps/web/src/content/documentation/es/categories.md`.

## 4. Archive

- [x] 4.1 `openspec validate eudr-result-language-zero-threshold --strict`, then archive the change and commit everything (code, tests, archived change, synced specs) in one commit.

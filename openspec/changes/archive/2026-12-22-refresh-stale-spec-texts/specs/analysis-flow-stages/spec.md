## MODIFIED Requirements

### Requirement: Stage 2 is never blocked and stage 3 needs results

Stages 1 and 2 SHALL always be pressable from another stage. Stage 3 SHALL be pressable only when
analysis results exist; without them it SHALL NOT be a control and SHALL say "Con los resultados de
la etapa 2". The current stage SHALL NOT be a control: it opens no dialog and goes nowhere. Pressing
another stage SHALL go to:
- stage 1: `/polygons-validation` when validation results exist, `/polygons-validation/upload-data`
  otherwise;
- stage 2: `/territorial-analysis` when analysis results exist; otherwise
  `/territorial-analysis/layers` when farms are loaded, where the polygon subset and the layers are
  chosen; otherwise `/territorial-analysis/upload-data`, where the polygons are uploaded;
- stage 3: `/report-generation`, where the report's polygons and layers are chosen. No dialog
  opens on the way.

No dialog stands between stage 1 and stage 2 (D5): the layers page is the step that chooses what
the analysis covers, and it starts no analysis until the user asks, so no analysis runs with a
polygon subset the user didn't choose. For the same reason no dialog stands between stage 2 and
stage 3: the report page is the step that chooses what the report covers, and it renders nothing
until the user asks.

Confirming a changed upload list on stage 2 ("Elegir capas") SHALL drop the validation results of
the farms loaded before: they don't describe the new farms. Stage 1 then shows "Sin realizar ·
recomendado", and no new farm is hidden as invalid. Confirming the list unchanged SHALL keep them.

The current stage SHALL be marked as the current step for assistive technologies.

#### Scenario: Stage 3 without results

- **WHEN** no analysis results exist
- **THEN** stage 3 can't be pressed or focused as a control

#### Scenario: Direct to stage 2 from stage 1

- **WHEN** the user is on stage 1 with nothing loaded and presses stage 2
- **THEN** the browser goes to `/territorial-analysis/upload-data`

#### Scenario: Stage 2 after a validation

- **WHEN** the polygons were validated, no analysis exists, and the user presses stage 2
- **THEN** the browser goes to `/territorial-analysis/layers`, which shows the polygon subset and
  the layers, and no analysis starts

#### Scenario: New farms on stage 2 after a validation

- **WHEN** the polygons of one file were validated, and on the stage 2 upload page the user adds
  another file to the list and presses "Elegir capas"
- **THEN** the earlier validation results are dropped and stage 1 shows "Sin realizar · recomendado"

#### Scenario: The list confirmed unchanged

- **WHEN** the polygons were validated, the user opens the stage 2 upload page and presses
  "Elegir capas" without changing the list
- **THEN** the validation results are kept and stage 1 still shows "Completada"

#### Scenario: Stage 2 pressed on stage 2

- **WHEN** the user is on `/territorial-analysis/layers` after a validation, before an analysis,
  for example while the analysis runs or after it failed
- **THEN** stage 2 is marked as the current step, is not a control, and nothing happens

#### Scenario: Stage 3 pressed on the report

- **WHEN** the user is on `/report-generation` with no polygon ticked
- **THEN** stage 3 is marked as the current step, is not a control, and no dialog opens

#### Scenario: Stage 3 from the stepper

- **WHEN** analysis results exist, the report page was never opened, and the user presses stage 3
- **THEN** the browser goes to `/report-generation` and no dialog opens

#### Scenario: Report choices of an earlier analysis

- **WHEN** the report's layers were chosen, the analysis was run again with other layers, and the
  user presses stage 3
- **THEN** the browser goes to `/report-generation`, which starts again with every polygon and
  every layer of the new analysis

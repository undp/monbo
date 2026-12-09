## ADDED Requirements

### Requirement: A new analysis discards the comments

When at least one polygon has a comment, pressing "Analizar" on the stage 2 layers page SHALL NOT
start the analysis. It SHALL open a warning titled "Se descartarán los comentarios" that says how
many polygons have a comment ("Hay 3 polígonos con comentario. Un análisis nuevo cambia los
resultados que justifican, así que se borrarán."; "Hay 1 polígono con comentario. …" for one),
with "Cancelar" and "Analizar y descartar". "Cancelar", the close button and Escape SHALL close it
and change nothing. "Analizar y descartar" SHALL start the analysis of the page's choices; every
comment SHALL be dropped when that analysis succeeds, and none when it fails. Without comments,
"Analizar" SHALL start the analysis at once, as before.

A recalculation of an outdated analysis (after a layer changed) SHALL keep every comment. Loading
new farms, on stage 1's or stage 2's upload, SHALL drop every comment together with the results.

#### Scenario: Analizar with comments

- **WHEN** 3 polygons have a comment and the user presses "Analizar"
- **THEN** the warning says "Hay 3 polígonos con comentario…", and no analysis request is sent

#### Scenario: Cancelling the warning

- **WHEN** the user presses "Cancelar" in the warning
- **THEN** no analysis starts and the 3 comments stay

#### Scenario: Confirming

- **WHEN** the user presses "Analizar y descartar" and the analysis succeeds
- **THEN** the results page shows the new results and no polygon has a comment

#### Scenario: A failed analysis

- **WHEN** the user confirms and the analysis request fails
- **THEN** the earlier results and their 3 comments stay

#### Scenario: Analizar without comments

- **WHEN** no polygon has a comment and the user presses "Analizar"
- **THEN** the analysis starts with no warning

#### Scenario: Recalculation after a layer change

- **WHEN** CO-0002 has a comment, a layer of the analysis changes, and the layers page recalculates
  the analysis on opening
- **THEN** CO-0002 still has its comment after the new results arrive

#### Scenario: New farms

- **WHEN** CO-0002 has a comment and the user uploads farms again on stage 1 or on stage 2
- **THEN** no polygon has a comment

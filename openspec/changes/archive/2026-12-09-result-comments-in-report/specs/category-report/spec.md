## ADDED Requirements

### Requirement: The farm sheet shows the polygon's comment

When a farm has a result comment (see `territorial-analysis`, "A polygon's result can carry a
comment"), its sheet SHALL show, after its results by category, a card titled "Comentario"
("Comment" in English) with the comment exactly as stored, keeping its line breaks. The card SHALL
NOT be split across pages. A farm without a comment SHALL show no such card. The comment SHALL NOT
change the farm's results, its category classes or the "N de M categorías sin observaciones"
line. The complete report, each per-farm report and each PDF of a large report's ZIP SHALL show
the same comment on the farm's sheet.

#### Scenario: A farm with a comment

- **WHEN** CO-0002 has the comment "Renovación del cafetal en 2022.\nActa adjunta." and the report
  is downloaded in Spanish
- **THEN** CO-0002's sheet shows, after its categories, "Comentario" and the two lines
  "Renovación del cafetal en 2022." and "Acta adjunta."

#### Scenario: English report

- **WHEN** the same report is downloaded in English
- **THEN** the card is titled "Comment" and the text is the same, untranslated

#### Scenario: A farm without a comment

- **WHEN** a farm has no comment
- **THEN** its sheet shows no "Comentario" card, and reads as before this change

#### Scenario: Per-farm reports

- **WHEN** the report is downloaded as one PDF per farm, or as a large report's ZIP
- **THEN** CO-0002's PDF shows the same card as its sheet in the complete report

#### Scenario: The longest comment

- **WHEN** a farm has a 500-character comment
- **THEN** its sheet prints the whole comment

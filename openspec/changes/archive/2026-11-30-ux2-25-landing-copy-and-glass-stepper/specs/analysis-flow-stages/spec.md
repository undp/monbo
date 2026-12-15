## REMOVED Requirements

### Requirement: The stepper's texts sit on a solid veil

**Reason**: The user chose to keep the stepper's earlier glass look over the forest image (PR #208 review), accepting the lower contrast of its dimmed texts.

**Migration**: Replaced by "The stepper is a glass panel over the forest image".

## ADDED Requirements

### Requirement: The stepper is a glass panel over the forest image

The stepper SHALL draw its stages on a translucent white panel (`rgba(255, 255, 255, 0.08)`) with
a background blur over the flow header's forest image and a hairline translucent border. A locked
stage's name SHALL be dimmed, and every stage's state line SHALL be drawn lighter than its name.

#### Scenario: A locked stage 3

- **WHEN** the user is on stage 1 without analysis results
- **THEN** the stepper is the translucent blurred panel, "Reporte" is dimmed and "Con los
  resultados de la etapa 2" is drawn lighter than the stage names

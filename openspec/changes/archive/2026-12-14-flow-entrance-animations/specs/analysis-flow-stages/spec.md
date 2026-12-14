## MODIFIED Requirements

### Requirement: The stepper shows progress with a staggered entrance

The stepper SHALL show the three stages joined by two progress bars. A completed stage SHALL show
a check instead of its number, and a skipped stage a dashed outline. The stages SHALL appear one
after another, and the bars SHALL fill after them, with a CSS animation only: each stage's rise and
each bar's fill SHALL last 0.25 s, with delays from 0 to 0.12 s, so the whole entrance ends within
400 ms of its start. A stage's base style SHALL NOT hide it. Users who ask the system for reduced
motion SHALL get the final state without animation. On a narrow screen the stages SHALL stack, the
bars SHALL be hidden, and the flow header SHALL fit the viewport's width.

#### Scenario: The entrance is short

- **WHEN** a stage page is painted
- **THEN** the three stages and both bars are in their final state 0.37 s later

#### Scenario: Reduced motion

- **WHEN** the browser reports `prefers-reduced-motion: reduce`
- **THEN** the stepper is shown in its final state with no entrance animation

#### Scenario: Phone width

- **WHEN** the viewport is 390 px wide
- **THEN** the three stages are stacked, and the flow header and the stepper add no horizontal
  scroll

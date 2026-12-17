## ADDED Requirements

### Requirement: The step cards rise in under 400 ms, in CSS only

The start page's three step cards and the two arrows between them SHALL enter with a CSS animation
only, one after another, and the last of them SHALL finish within 400 ms of the animation's start
(each rise lasts 0.25 s; the delays go from 0 to 0.12 s). Their base style SHALL NOT hide them: a
card or an arrow SHALL be hidden only while its own animation is pending, so that if animations
don't run the cards are simply visible. Users who ask the system for reduced motion SHALL get the
cards and arrows in their final state, with no animation.

#### Scenario: Every card is in place within 400 ms

- **WHEN** the start page is painted
- **THEN** the third card, the last to rise, is in its final place 0.37 s later

#### Scenario: Animations don't run

- **WHEN** the browser doesn't run CSS animations
- **THEN** the three cards and the arrows are visible, not left at opacity 0

#### Scenario: Reduced motion

- **WHEN** the browser reports `prefers-reduced-motion: reduce`
- **THEN** the cards and the arrows show in their final state, with no entrance animation

## MODIFIED Requirements

### Requirement: The modal shows how to draw

The modal's drawing toolbar SHALL have a "How to draw?" button, with an information icon. It SHALL open a larger dialog with an animation, in the user's language, recorded from the modal itself, and the steps written out in the same order. The animation SHALL show a polygon being drawn (clicks on the map, then "Close polygon") and a vertex dragged, then a second part added with "Add part". Neither the animation nor the steps SHALL show or mention holes. The animation SHALL NOT cover the map.

#### Scenario: Asking how to draw

- **WHEN** the user presses "How to draw?" in the modal
- **THEN** a dialog shows the animation large, with the steps, and closing it returns to the drawing

#### Scenario: Learning to add a hole and a part

- **WHEN** the user watches the animation
- **THEN** it shows a second part drawn beside the farm and closed with "Close polygon", and no hole is drawn


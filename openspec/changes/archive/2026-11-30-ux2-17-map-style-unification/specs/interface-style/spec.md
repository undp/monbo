## ADDED Requirements

### Requirement: Maps share one style

Every map that shows farms as results, the validation modals' maps and the stage 2 results map,
SHALL use satellite imagery. A farm SHALL be drawn with a thick dark outline under a light stroke,
and the farm a modal is about SHALL also have a translucent fill. Neighbours SHALL take their
colours from one shared palette, in which every colour has at least 4.5:1 contrast against the
dark outline; overlap areas SHALL be red and filled. The colour dots of a modal's list SHALL use
the same colours as its map, with the same dark edge.

#### Scenario: Reviewing an overlap

- **WHEN** the user opens the overlaps of CO-007, which overlaps CO-002
- **THEN** the map is satellite imagery, CO-007 is drawn with a dark outline and a translucent
  fill, CO-002 in the palette's first colour, the overlap in red, and CO-002's dot in the list has
  the colour of its outline on the map

#### Scenario: Same farm, same style

- **WHEN** the user opens a farm's detail in stage 1 and later finds it on the stage 2 map
- **THEN** both maps are satellite imagery and draw the farm with the same outline

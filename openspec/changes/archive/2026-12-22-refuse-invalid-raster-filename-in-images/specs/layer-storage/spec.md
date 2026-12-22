## ADDED Requirements

### Requirement: Tiles and images refuse a layer whose raster file name is invalid

`GET /layer_analysis/tiles/{country}/{map_id}/dynamic/{z}/{x}/{y}.png` and
`POST /layer_analysis/generate-image` SHALL answer 400, naming the layer and the field
`raster_filename`, when the requested layer's `raster_filename` is present and is neither `null`
nor a string (a hand edit of the index). They SHALL NOT answer 500. A layer without a raster
(`raster_filename` missing, `null` or empty) SHALL keep answering 404. `POST /layer_analysis/analyze`
SHALL keep reporting such a layer's farms as not computed (`value: null`).

#### Scenario: Hand-edited raster file name on a tile

- **WHEN** CO's layer 0 has `raster_filename: 5` and a client requests
  `/layer_analysis/tiles/CO/0/dynamic/12/1/1.png`
- **THEN** the response is 400 and its detail names layer 0 and `raster_filename`

#### Scenario: Hand-edited raster file name on an image

- **WHEN** CO's layer 0 has `raster_filename: ["loss.tif"]` and a client posts an image request
  for `country: "CO"` and `mapId: 0`
- **THEN** the response is 400 and its detail names layer 0 and `raster_filename`

#### Scenario: Layer without a raster

- **WHEN** CO's layer 0 has `raster_filename: null` and a client requests one of its tiles
- **THEN** the response is 404 "Map raster not found"

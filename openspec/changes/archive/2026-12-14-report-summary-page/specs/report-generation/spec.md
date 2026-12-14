## MODIFIED Requirements

### Requirement: A large report's ZIP is built farm by farm

The web SHALL build a large report's ZIP one farm at a time: fetch that farm's images, render its PDF off the main thread, add it to the ZIP, and release that farm's images and object URLs before moving on. Once every farm is in, it SHALL add the summary file (see `category-report`, "The ZIP of one PDF per polygon carries the summary"), from a summary the page computes once and sends with the job's start; a cancelled job SHALL NOT render it. It MAY fetch the images of a bounded number of upcoming farms ahead, but the images held in memory SHALL NOT grow with the number of farms. While the ZIP is built, the page SHALL show progress as farms done out of the total, and SHALL stay responsive. Leaving the page or changing the selection SHALL cancel the job. A transient failure of one image request SHALL be retried before the job fails. A layer that changed after the analysis SHALL still invalidate the analysis (`MapLayerChangedError`).

#### Scenario: 1000 farms × 5 layers

- **WHEN** the user downloads the ZIP of a report with 1000 farms × 5 layers
- **THEN** the ZIP is saved with 1000 farm PDFs and `00-resumen.pdf`, the tab doesn't crash, and the progress went from 0 to 1000

#### Scenario: Progress

- **WHEN** the ZIP of a large report is being built
- **THEN** a card centered on the page shows the percentage and "N of M farms", with N increasing as each farm's PDF is added, and a "Cancel" button
- **AND** the user can still scroll and navigate

#### Scenario: Leaving cancels

- **WHEN** the user leaves the report page while the ZIP is being built
- **THEN** no more image requests are made for that job, and the worker stops

#### Scenario: Transient image failure

- **WHEN** one `/generate-image` request fails once with a network error or a 5xx response during the job
- **THEN** that request is retried, and the ZIP completes


// Plain values, importable from the server page components.

export const APP_HEADER_HEIGHT = 64;
export const FLOW_BOTTOM_BAR_HEIGHT = 72;
export const NEXT_STAGE_BAR_HEIGHT = 88;
export const STEP_FOOTER_HEIGHT = 72;
export const BAR_GAP = 32;

/**
 * Height of a results table section on a stage page: the viewport below the app
 * header, ending `BAR_GAP` above the next-stage bar, so the table stays usable
 * while the flow header scrolls away above it and its last row is never hidden
 * behind the bar. Stage 1's results use it as their most: a short table is only
 * as tall as its rows.
 */
export const RESULTS_SECTION_HEIGHT = `max(420px, calc(100vh - ${APP_HEADER_HEIGHT}px - ${NEXT_STAGE_BAR_HEIGHT}px - ${BAR_GAP}px))`;

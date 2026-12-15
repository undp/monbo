// Absolute, so the report's assets resolve the same in the window and in the PDF
// worker (src/workers/reportPdf.worker.tsx).
export const assetUrl = (path: string) =>
  new URL(path, globalThis.location.origin).href;

export const REPORT_COVER_IMAGE = "/images/report/cover-aerial.jpg";
export const REPORT_LOGO = "/images/report/monbo-logo.png";
export const REPORT_LOGO_WHITE = "/images/report/monbo-logo-white.png";

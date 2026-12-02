import { randomUuid } from "./randomUuid";

/** One successful analysis. It lives only in the browser, next to its results. */
export interface AnalysisRun {
  id: string;
  /** ISO instant (UTC) the analysis finished. */
  analyzedAt: string;
}

export const newAnalysisRun = (now: Date = new Date()): AnalysisRun => ({
  id: randomUuid(),
  analyzedAt: now.toISOString(),
});

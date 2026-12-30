import type { RuntimeConfig } from "@/config/runtime";
import type {
  LayerAnalysisMapResults,
  MapData,
} from "@/interfaces/LayerAnalysis";
import type { FarmData } from "@/interfaces/Farm";
import type { CountryAlert } from "@/interfaces/PolygonValidation";
import type { LayerCategory } from "@/interfaces/LayerCategory";
import type { UploadField } from "@/interfaces/UploadField";
import type { AnalysisRun } from "@/utils/analysisRun";
import type { ResultComments } from "@/utils/resultComments";
import type { LayerImageBlob } from "@/utils/layerImages";
import type { ReportSummary } from "@/utils/reportSummary";

// Messages between the report page and src/workers/reportPdf.worker.tsx. Everything
// here is structured-cloneable: the worker can't receive `t` or blob URLs, so it
// gets the locale, the runtime config and the images' Blobs.

export interface ReportPdfRequest {
  /** One PDF with every farm, or a ZIP with one PDF per farm. */
  kind: "complete" | "perFarm";
  locale: string;
  showLinks: boolean;
  config: RuntimeConfig;
  farms: FarmData[];
  results: LayerAnalysisMapResults[];
  maps: MapData[];
  /** The country's categories: each layer's rule and texts. */
  categories: LayerCategory[];
  /** Whether the images have the satellite background (its caption). */
  satelliteBackground: boolean;
  images: LayerImageBlob[];
  /** The analysed farms' country alerts: each prints on its sheet. */
  countryAlerts: CountryAlert[];
  /** The selected country's upload fields (null: not loaded), as the sheets print them. */
  uploadFields: UploadField[] | null;
  /** The name of the report the farms were validated for (null: unknown): it titles the PDF. */
  reportName: string | null;
  /** The ticked farms' result comments: each prints on its sheet. */
  comments: ResultComments;
  /** The analysis run every PDF prints. */
  run: AnalysisRun;
}

/**
 * A large report's ZIP, built farm by farm (one job per download): the page starts
 * the job, adds each farm with only that farm's results and images as they arrive,
 * and finishes it. The worker never holds more than the farms in flight.
 */
export type ZipCommand =
  | {
      op: "start";
      locale: string;
      config: RuntimeConfig;
      maps: MapData[];
      categories: LayerCategory[];
      satelliteBackground: boolean;
      countryAlerts: CountryAlert[];
      /** The selected country's upload fields (null: not loaded), for every PDF. */
      uploadFields: UploadField[] | null;
      /** The farms' report name (null: unknown), for every PDF's title and cover. */
      reportName: string | null;
      comments: ResultComments;
      /** The analysis run every PDF prints. */
      run: AnalysisRun;
      /** The summary the ZIP's own file prints, computed once; null for one farm. */
      summary: ReportSummary | null;
    }
  | {
      op: "add";
      farm: FarmData;
      /** Only this farm's results, per selected layer. */
      results: LayerAnalysisMapResults[];
      images: LayerImageBlob[];
    }
  | { op: "finish" }
  | { op: "cancel" };

export type ReportPdfMessage =
  | { id: number; request: ReportPdfRequest }
  | { id: number; job: number; zip: ZipCommand };

export type ReportPdfResponse =
  | { id: number; blob: Blob }
  | { id: number; error: string }
  /** A ZIP job's `start`, `add` or `cancel` was done: `added` farms are in its ZIP. */
  | { id: number; added: number };

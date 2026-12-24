import { pdf } from "@react-pdf/renderer";
import JSZip from "jszip";
import type { TFunction } from "i18next";
import initTranslations from "@/utils/i18n";
import i18nConfig from "@/i18nConfig";
import { setRuntimeConfig } from "@/config/runtime";
import {
  ReportDocument,
  SummaryDocument,
  registerReportFonts,
  type ReportImage,
} from "@/utils/report";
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
import { reportSummary, type ReportSummary } from "@/utils/reportSummary";
import type { LayerImageBlob } from "@/utils/layerImages";
import type {
  ReportPdfMessage,
  ReportPdfRequest,
  ReportPdfResponse,
  ZipCommand,
} from "./reportPdfProtocol";

// Renders the report off the main thread, so the page doesn't freeze. One worker
// per report page, reused for every render: @react-pdf keeps its font and image
// caches between documents.

const scope = self as unknown as Worker;

// The namespaces the report reads (it always prefixes its keys).
const NAMESPACES = ["reportGeneration", "common", "territorialAnalysis", "polygonValidation"];

// Only this page messages the worker, but the locale picks the translations: use
// the configured value that matches it, never the message's own string.
const supportedLocale = (locale: string) => {
  const supported = i18nConfig.locales.find((l) => l === locale);
  if (!supported) throw new Error(`Unsupported locale: ${locale}`);
  return supported;
};

const translations = new Map<string, Promise<TFunction>>();
const getT = (locale: string) => {
  if (!translations.has(locale))
    translations.set(
      locale,
      initTranslations(locale, NAMESPACES).then(({ t }) => t)
    );
  return translations.get(locale)!;
};

type Locale = ReturnType<typeof supportedLocale>;

/** Object URLs for `images` while `callback` runs, revoked afterwards. */
const withImageUrls = async <T,>(
  images: LayerImageBlob[],
  callback: (images: ReportImage[]) => Promise<T>
): Promise<T> => {
  const withUrls = images.map(({ mapId, farmId, blob }) => ({
    mapId,
    farmId,
    url: URL.createObjectURL(blob),
  }));
  try {
    return await callback(withUrls);
  } finally {
    withUrls.forEach(({ url }) => URL.revokeObjectURL(url));
  }
};

const renderDocument = (params: {
  farms: FarmData[];
  results: LayerAnalysisMapResults[];
  maps: MapData[];
  categories: LayerCategory[];
  satelliteBackground: boolean;
  images: ReportImage[];
  t: TFunction;
  locale: Locale;
  showLinks: boolean;
  countryAlerts: CountryAlert[];
  uploadFields: UploadField[] | null;
  reportName: string | null;
  comments: ResultComments;
  run: AnalysisRun;
}) =>
  pdf(
    <ReportDocument
      farmsData={params.farms}
      territorialAnalysisResults={params.results}
      mapsData={params.maps}
      categories={params.categories}
      satelliteBackground={params.satelliteBackground}
      images={params.images}
      t={params.t}
      language={params.locale}
      showLinks={params.showLinks}
      countryAlerts={params.countryAlerts}
      uploadFields={params.uploadFields}
      reportName={params.reportName}
      comments={params.comments}
      run={params.run}
    />
  ).toBlob();

const renderSummary = (params: {
  summary: ReportSummary;
  maps: MapData[];
  categories: LayerCategory[];
  t: TFunction;
  locale: Locale;
  run: AnalysisRun;
  reportName: string | null;
}) =>
  pdf(
    <SummaryDocument
      summary={params.summary}
      maps={params.maps}
      categories={params.categories}
      t={params.t}
      language={params.locale}
      run={params.run}
      reportName={params.reportName}
    />
  ).toBlob();

const summaryFileName = (t: TFunction) => t("reportGeneration:summary:fileName");

const zipComment = (run: AnalysisRun) => `Monbo analysis ${run.id}`;

const zipFileName = (farm: FarmData) => `report_farm_${farm.id}.pdf`;

const render = async (request: ReportPdfRequest): Promise<Blob> => {
  registerReportFonts();
  setRuntimeConfig(request.config);
  const locale = supportedLocale(request.locale);
  const t = await getT(locale);
  return withImageUrls(request.images, async (images) => {
    const document = (farms: FarmData[]) =>
      renderDocument({
        farms,
        results: request.results,
        maps: request.maps,
        categories: request.categories,
        satelliteBackground: request.satelliteBackground,
        images,
        t,
        locale,
        showLinks: request.showLinks,
        countryAlerts: request.countryAlerts,
        uploadFields: request.uploadFields,
        reportName: request.reportName,
        comments: request.comments,
        run: request.run,
      });
    if (request.kind === "complete") return document(request.farms);

    const zip = new JSZip();
    for (const farm of request.farms) {
      zip.file(zipFileName(farm), await document([farm]));
    }
    if (request.farms.length > 1)
      zip.file(
        summaryFileName(t),
        await renderSummary({
          summary: reportSummary(
            request.farms,
            request.results,
            request.maps,
            request.categories,
            request.uploadFields
          ),
          maps: request.maps,
          categories: request.categories,
          t,
          locale,
          run: request.run,
          reportName: request.reportName,
        })
      );
    return zip.generateAsync({ type: "blob", comment: zipComment(request.run) });
  });
};

// A large report's ZIP jobs, by id: each holds its ZIP and what every farm's PDF
// shares. Its farms arrive one by one (`add`) with only their own images, so the
// worker never holds more than the farms in flight.
interface ZipJob {
  zip: JSZip;
  locale: Locale;
  t: TFunction;
  maps: MapData[];
  categories: LayerCategory[];
  satelliteBackground: boolean;
  countryAlerts: CountryAlert[];
  uploadFields: UploadField[] | null;
  reportName: string | null;
  comments: ResultComments;
  run: AnalysisRun;
  summary: ReportSummary | null;
  added: number;
}
const zipJobs = new Map<number, ZipJob>();

const runZipCommand = async (
  job: number,
  command: ZipCommand
): Promise<{ added: number } | { blob: Blob }> => {
  if (command.op === "start") {
    registerReportFonts();
    setRuntimeConfig(command.config);
    const locale = supportedLocale(command.locale);
    zipJobs.set(job, {
      zip: new JSZip(),
      locale,
      t: await getT(locale),
      maps: command.maps,
      categories: command.categories,
      satelliteBackground: command.satelliteBackground,
      countryAlerts: command.countryAlerts,
      uploadFields: command.uploadFields,
      reportName: command.reportName,
      comments: command.comments,
      run: command.run,
      summary: command.summary,
      added: 0,
    });
    return { added: 0 };
  }
  if (command.op === "cancel") {
    const state = zipJobs.get(job);
    zipJobs.delete(job);
    return { added: state?.added ?? 0 };
  }
  const state = zipJobs.get(job);
  if (!state) throw new Error(`Unknown or cancelled ZIP job ${job}`);
  if (command.op === "finish") {
    zipJobs.delete(job);
    if (state.summary)
      state.zip.file(
        summaryFileName(state.t),
        await renderSummary({
          summary: state.summary,
          maps: state.maps,
          categories: state.categories,
          t: state.t,
          locale: state.locale,
          run: state.run,
          reportName: state.reportName,
        })
      );
    // STORE: the PDFs are already compressed (DCT images, Flate text).
    return {
      blob: await state.zip.generateAsync({
        type: "blob",
        compression: "STORE",
        comment: zipComment(state.run),
      }),
    };
  }
  const blob = await withImageUrls(command.images, (images) =>
    renderDocument({
      farms: [command.farm],
      results: command.results,
      maps: state.maps,
      categories: state.categories,
      satelliteBackground: state.satelliteBackground,
      images,
      t: state.t,
      locale: state.locale,
      showLinks: true,
      countryAlerts: state.countryAlerts,
      uploadFields: state.uploadFields,
      reportName: state.reportName,
      comments: state.comments,
      run: state.run,
    })
  );
  // Cancelled while this farm rendered: drop it.
  if (zipJobs.get(job) !== state) return { added: state.added };
  state.zip.file(zipFileName(command.farm), blob);
  return { added: ++state.added };
};

scope.onmessage = async (event: MessageEvent<ReportPdfMessage>) => {
  const message = event.data;
  const { id } = message;
  let response: ReportPdfResponse;
  try {
    response =
      "zip" in message
        ? { id, ...(await runZipCommand(message.job, message.zip)) }
        : { id, blob: await render(message.request) };
  } catch (error) {
    console.error("Error rendering the report", error);
    response = {
      id,
      error: error instanceof Error ? error.message : String(error),
    };
  }
  scope.postMessage(response);
};

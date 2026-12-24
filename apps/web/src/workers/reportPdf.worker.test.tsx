import {
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
  type MockInstance,
} from "vitest";
import type { ReactElement } from "react";
import { pdf } from "@react-pdf/renderer";
import JSZip from "jszip";
import { makeAnalysisRun, makeCategory, makeFarm, makeMap, makeMapResults, makeRuntimeConfig} from "@/test/factories";
import { createTestI18n } from "@/test/i18n";
import { countryAlertText } from "@/utils/countryAlerts";
import type { TFunction } from "i18next";
import type { CountryAlert } from "@/interfaces/PolygonValidation";
import type { UploadField } from "@/interfaces/UploadField";
import defaultFields from "@/test/fixtures/defaultUploadFields.json";
import { reportSummary, type ReportSummary } from "@/utils/reportSummary";
import type { ReportPdfMessage, ReportPdfRequest } from "./reportPdfProtocol";

// The worker hands the categories and the satellite flag to the document. pdf() is
// replaced: rendering a real PDF needs the fonts, served by the app.
vi.mock("@react-pdf/renderer", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@react-pdf/renderer")>()),
  pdf: vi.fn(() => ({ toBlob: async () => new Blob(["%PDF"]) })),
}));

const CONFIG = makeRuntimeConfig({ deforestationThresholdPercentage: 2, overlapThresholdPercentage: 1 });
const CATEGORIES = [makeCategory(), makeCategory({ id: "agricultural_frontier" })];
const RUN = makeAnalysisRun();
const FIELDS = defaultFields as UploadField[];

const ALERTS: CountryAlert[] = [
  {
    type: "outside_declared_country",
    farmId: "F01",
    declaredCountry: "PE",
    detectedCountry: "CR",
  },
];

const COMMENTS = { F01: "Acta adjunta." };

// The worker module (which sets `self.onmessage`) and its translations are loaded
// once, with room for a cold import on a busy machine. Each test then only sends
// messages, and reads only its own responses.
beforeAll(async () => {
  await createTestI18n("es"); // the worker's translations load with real timers
  await import("./reportPdf.worker");
}, 60_000);

let posted: MockInstance<(message: unknown) => void>;
beforeEach(() => {
  posted = vi.spyOn(self, "postMessage").mockImplementation(() => {});
  vi.mocked(pdf).mockClear();
});

/** Sends `message` to the worker and returns its response to that message. */
const send = async (message: ReportPdfMessage) => {
  await (self.onmessage as (event: MessageEvent) => Promise<void>)(
    new MessageEvent("message", { data: message })
  );
  return posted.mock.calls
    .map(([response]) => response as { id: number })
    .find(({ id }) => id === message.id);
};

/** The props of the document passed to pdf() in its n-th call. */
const documentProps = (n = 0) =>
  (vi.mocked(pdf).mock.calls[n][0] as ReactElement<Record<string, unknown>>)
    .props;

/** The comment of the ZIP the worker answered with (JSZip's types omit it). */
const zipComment = async (response: unknown) => {
  const zip = await JSZip.loadAsync((response as { blob: Blob }).blob);
  return (zip as unknown as { comment: string }).comment;
};

describe("the report worker", () => {
  it("renders a request with its categories and satellite flag", async () => {
    const request: ReportPdfRequest = {
      kind: "complete",
      locale: "es",
      showLinks: true,
      config: CONFIG,
      farms: [makeFarm()],
      results: [makeMapResults(1, { F01: 0.5 })],
      maps: [makeMap()],
      categories: CATEGORIES,
      satelliteBackground: true,
      images: [],
      countryAlerts: ALERTS,
      uploadFields: null,
      reportName: null,
      comments: {},
      run: RUN,
    };

    const response = await send({ id: 1, request });

    expect(response).toMatchObject({ id: 1, blob: expect.any(Blob) });
    expect(documentProps()).toMatchObject({
      categories: CATEGORIES,
      satelliteBackground: true,
      language: "es",
      countryAlerts: ALERTS,
      uploadFields: null,
      reportName: null,
      comments: {},
      run: RUN,
    });
  });

  it("keeps a ZIP job's categories for each farm it adds", async () => {
    await send({
      id: 10,
      job: 7,
      zip: {
        op: "start",
        locale: "es",
        config: CONFIG,
        maps: [makeMap()],
        categories: CATEGORIES,
        satelliteBackground: false,
        countryAlerts: ALERTS,
        uploadFields: null,
        reportName: null,
        comments: {},
        run: RUN,
        summary: null,
      },
    });
    const added = await send({
      id: 11,
      job: 7,
      zip: {
        op: "add",
        farm: makeFarm(),
        results: [makeMapResults(1, { F01: 0.5 })],
        images: [],
      },
    });

    expect(added).toEqual({ id: 11, added: 1 });
    expect(documentProps()).toMatchObject({
      categories: CATEGORIES,
      satelliteBackground: false,
    });
  });

  it("gives the country alerts to the document of every report shape", async () => {
    const base: ReportPdfRequest = {
      kind: "complete",
      locale: "es",
      showLinks: true,
      config: CONFIG,
      farms: [makeFarm({ id: "F01" }), makeFarm({ id: "F02" })],
      results: [makeMapResults(1, { F01: 0.5, F02: 0.1 })],
      maps: [makeMap()],
      categories: CATEGORIES,
      satelliteBackground: false,
      images: [],
      countryAlerts: ALERTS,
      uploadFields: null,
      reportName: null,
      comments: {},
      run: RUN,
    };
    await send({ id: 70, request: base });
    await send({ id: 71, request: { ...base, kind: "perFarm" } });
    await send({
      id: 72,
      job: 10,
      zip: {
        op: "start",
        locale: "es",
        config: CONFIG,
        maps: [makeMap()],
        categories: CATEGORIES,
        satelliteBackground: false,
        countryAlerts: ALERTS,
        uploadFields: null,
        reportName: null,
        comments: {},
        run: RUN,
        summary: null,
      },
    });
    await send({
      id: 73,
      job: 10,
      zip: {
        op: "add",
        farm: makeFarm(),
        results: [makeMapResults(1, { F01: 0.5 })],
        images: [],
      },
    });

    // One full PDF, one per farm (two), the summary (call 3, which has no sheets
    // to print them on) and one ZIP job farm.
    expect(vi.mocked(pdf)).toHaveBeenCalledTimes(5);
    for (const n of [0, 1, 2, 4]) expect(documentProps(n).countryAlerts).toEqual(ALERTS);
  });

  it("gives the result comments to the document of every report shape", async () => {
    const base: ReportPdfRequest = {
      kind: "complete",
      locale: "es",
      showLinks: true,
      config: CONFIG,
      farms: [makeFarm({ id: "F01" }), makeFarm({ id: "F02" })],
      results: [makeMapResults(1, { F01: 0.5, F02: 0.1 })],
      maps: [makeMap()],
      categories: CATEGORIES,
      satelliteBackground: false,
      images: [],
      countryAlerts: [],
      uploadFields: null,
      reportName: null,
      comments: COMMENTS,
      run: RUN,
    };
    await send({ id: 70, request: base });
    await send({ id: 71, request: { ...base, kind: "perFarm" } });
    await send({
      id: 72,
      job: 10,
      zip: {
        op: "start",
        locale: "es",
        config: CONFIG,
        maps: [makeMap()],
        categories: CATEGORIES,
        satelliteBackground: false,
        countryAlerts: [],
        uploadFields: null,
        reportName: null,
        comments: COMMENTS,
        run: RUN,
        summary: null,
      },
    });
    await send({
      id: 73,
      job: 10,
      zip: {
        op: "add",
        farm: makeFarm(),
        results: [makeMapResults(1, { F01: 0.5 })],
        images: [],
      },
    });

    // One full PDF, one per farm (two), the summary (call 3, which has no sheets
    // to print them on) and one ZIP job farm.
    expect(vi.mocked(pdf)).toHaveBeenCalledTimes(5);
    for (const n of [0, 1, 2, 4]) expect(documentProps(n).comments).toEqual(COMMENTS);
  });

  it("gives the request's run to every PDF, complete or per farm", async () => {
    const base: ReportPdfRequest = {
      kind: "complete",
      locale: "es",
      showLinks: true,
      config: CONFIG,
      farms: [makeFarm({ id: "F01" }), makeFarm({ id: "F02" })],
      results: [makeMapResults(1, { F01: 0.5, F02: 0.1 })],
      maps: [makeMap()],
      categories: CATEGORIES,
      satelliteBackground: false,
      images: [],
      countryAlerts: [],
      uploadFields: null,
      reportName: null,
      comments: {},
      run: RUN,
    };

    await send({ id: 40, request: base });
    await send({ id: 41, request: { ...base, kind: "perFarm" } });

    expect(vi.mocked(pdf)).toHaveBeenCalledTimes(4);
    for (const n of [0, 1, 2, 3]) expect(documentProps(n).run).toEqual(RUN);
  });

  it("writes the run's ID in the comment of the separated reports' ZIP", async () => {
    const response = await send({
      id: 50,
      request: {
        kind: "perFarm",
        locale: "es",
        showLinks: true,
        config: CONFIG,
        farms: [makeFarm()],
        results: [makeMapResults(1, { F01: 0.5 })],
        maps: [makeMap()],
        categories: CATEGORIES,
        satelliteBackground: false,
        images: [],
        countryAlerts: [],
        uploadFields: null,
        reportName: null,
        comments: {},
        run: RUN,
      },
    });

    expect(await zipComment(response)).toBe(`Monbo analysis ${RUN.id}`);
  });

  it("keeps a large report's run for each farm it adds and in its ZIP's comment", async () => {
    await send({
      id: 60,
      job: 9,
      zip: {
        op: "start",
        locale: "es",
        config: CONFIG,
        maps: [makeMap()],
        categories: CATEGORIES,
        satelliteBackground: false,
        countryAlerts: [],
        uploadFields: null,
        reportName: null,
        comments: {},
        run: RUN,
        summary: null,
      },
    });
    await send({
      id: 61,
      job: 9,
      zip: {
        op: "add",
        farm: makeFarm(),
        results: [makeMapResults(1, { F01: 0.5 })],
        images: [],
      },
    });
    const finished = await send({ id: 62, job: 9, zip: { op: "finish" } });

    expect(documentProps().run).toEqual(RUN);
    expect(await zipComment(finished)).toBe(`Monbo analysis ${RUN.id}`);
  });

  it("hands the request's upload fields to the document", async () => {
    await send({
      id: 80,
      request: {
        kind: "complete",
        locale: "es",
        showLinks: true,
        config: CONFIG,
        farms: [makeFarm()],
        results: [makeMapResults(1, { F01: 0.5 })],
        maps: [makeMap()],
        categories: CATEGORIES,
        satelliteBackground: false,
        images: [],
        countryAlerts: [],
        uploadFields: FIELDS,
        reportName: null,
        comments: {},
        run: RUN,
      },
    });

    expect(documentProps().uploadFields).toEqual(FIELDS);
  });

  it("keeps a ZIP job's upload fields for every farm it adds", async () => {
    await send({
      id: 90,
      job: 11,
      zip: {
        op: "start",
        locale: "es",
        config: CONFIG,
        maps: [makeMap()],
        categories: CATEGORIES,
        satelliteBackground: false,
        countryAlerts: [],
        uploadFields: FIELDS,
        reportName: null,
        comments: {},
        run: RUN,
        summary: null,
      },
    });
    for (const id of [91, 92]) {
      await send({
        id,
        job: 11,
        zip: {
          op: "add",
          farm: makeFarm({ id: `F${id}` }),
          results: [makeMapResults(1, { [`F${id}`]: 0.5 })],
          images: [],
        },
      });
    }

    expect(vi.mocked(pdf)).toHaveBeenCalledTimes(2);
    for (const n of [0, 1]) expect(documentProps(n).uploadFields).toEqual(FIELDS);
  });

  it("names the farms' report in every PDF of a ZIP, the summary included", async () => {
    await send({
      id: 100,
      job: 12,
      zip: {
        op: "start",
        locale: "es",
        config: CONFIG,
        maps: [makeMap()],
        categories: CATEGORIES,
        satelliteBackground: false,
        countryAlerts: [],
        uploadFields: null,
        reportName: "Orgánico",
        comments: {},
        run: RUN,
        summary: reportSummary(
          [makeFarm()],
          [makeMapResults(1, { F01: 0.5 })],
          [makeMap()],
          CATEGORIES
        ),
      },
    });
    await send({
      id: 101,
      job: 12,
      zip: {
        op: "add",
        farm: makeFarm(),
        results: [makeMapResults(1, { F01: 0.5 })],
        images: [],
      },
    });
    await send({ id: 102, job: 12, zip: { op: "finish" } });

    expect(vi.mocked(pdf)).toHaveBeenCalledTimes(2);
    for (const n of [0, 1]) expect(documentProps(n).reportName).toBe("Orgánico");
  });

  it("names the request's report in the document and the summary", async () => {
    const request: ReportPdfRequest = {
      kind: "perFarm",
      locale: "es",
      showLinks: true,
      config: CONFIG,
      farms: [makeFarm({ id: "F01" }), makeFarm({ id: "F02" })],
      results: [makeMapResults(1, { F01: 0.5, F02: 0.1 })],
      maps: [makeMap()],
      categories: CATEGORIES,
      satelliteBackground: false,
      images: [],
      countryAlerts: [],
      uploadFields: null,
      reportName: "Orgánico",
      comments: {},
      run: RUN,
    };

    await send({ id: 103, request });

    expect(vi.mocked(pdf)).toHaveBeenCalledTimes(3);
    for (const n of [0, 1, 2]) expect(documentProps(n).reportName).toBe("Orgánico");
  });

  it("translates a country alert with the worker's own namespaces", async () => {
    const request: ReportPdfRequest = {
      kind: "complete",
      locale: "es",
      showLinks: true,
      config: CONFIG,
      farms: [makeFarm()],
      results: [makeMapResults(1, { F01: 0.5 })],
      maps: [makeMap()],
      categories: CATEGORIES,
      satelliteBackground: false,
      images: [],
      countryAlerts: ALERTS,
      uploadFields: null,
      reportName: null,
      comments: {},
      run: RUN,
    };

    await send({ id: 30, request });

    const t = documentProps().t as TFunction;
    expect(countryAlertText(ALERTS[0], t)).toBe(
      "Fuera del país declarado (detectado: CR)"
    );
  });
});

describe("the summary file of a ZIP", () => {
  const farms = [makeFarm({ id: "F01" }), makeFarm({ id: "F02" })];
  const perFarm = (locale: "es" | "en", list = farms): ReportPdfRequest => ({
    kind: "perFarm",
    locale,
    showLinks: true,
    config: CONFIG,
    farms: list,
    results: [makeMapResults(1, { F01: 0.5, F02: 0.1 })],
    maps: [makeMap()],
    categories: CATEGORIES,
    satelliteBackground: false,
    images: [],
    countryAlerts: [],
    uploadFields: null,
    reportName: null,
    comments: {},
    run: RUN,
  });
  const names = async (response: unknown) =>
    Object.keys(
      (await JSZip.loadAsync((response as { blob: Blob }).blob)).files
    ).sort();
  const startJob = (id: number, job: number, summary: ReportSummary | null) =>
    send({
      id,
      job,
      zip: {
        op: "start",
        locale: "es",
        config: CONFIG,
        maps: [makeMap()],
        categories: CATEGORIES,
        satelliteBackground: false,
        countryAlerts: [],
        uploadFields: null,
        reportName: null,
        comments: {},
        run: RUN,
        summary,
      },
    });
  const finishJob = (id: number, job: number) =>
    send({ id, job, zip: { op: "finish" } });
  const SUMMARY = reportSummary(
    farms,
    [makeMapResults(1, { F01: 0.5, F02: 0.1 })],
    [makeMap()],
    CATEGORIES
  );

  it("adds 00-resumen.pdf to the separated ZIP of two farms", async () => {
    const response = await send({ id: 200, request: perFarm("es") });

    expect(await names(response)).toEqual([
      "00-resumen.pdf",
      "report_farm_F01.pdf",
      "report_farm_F02.pdf",
    ]);
    expect(vi.mocked(pdf)).toHaveBeenCalledTimes(3);
    expect(documentProps(2).summary).toMatchObject({ farmCount: 2 });
    expect(documentProps(0).summary).toBeUndefined();
  });

  it("builds the separated ZIP's summary with the request's upload fields", async () => {
    const productionOut = FIELDS.map((field) =>
      field.id === "production" ? ({ ...field, inReport: false } as UploadField) : field
    );
    await send({
      id: 203,
      request: { ...perFarm("es"), uploadFields: productionOut },
    });

    expect(documentProps(2).summary).toMatchObject({
      production: { inReport: false },
    });
  });

  it("names it 00-summary.pdf in English", async () => {
    const response = await send({ id: 201, request: perFarm("en") });

    expect(await names(response)).toContain("00-summary.pdf");
  });

  it("adds none to the ZIP of one farm", async () => {
    const response = await send({ id: 202, request: perFarm("es", [farms[0]]) });

    expect(await names(response)).toEqual(["report_farm_F01.pdf"]);
  });

  it("adds a large job's summary when it finishes", async () => {
    await startJob(210, 20, SUMMARY);
    await send({
      id: 211,
      job: 20,
      zip: {
        op: "add",
        farm: farms[0],
        results: [makeMapResults(1, { F01: 0.5 })],
        images: [],
      },
    });
    const response = await finishJob(212, 20);

    expect(await names(response)).toEqual(["00-resumen.pdf", "report_farm_F01.pdf"]);
    expect(documentProps(1).summary).toBe(SUMMARY);
  });

  it("adds none to a large job started without a summary", async () => {
    await startJob(220, 21, null);
    const response = await finishJob(221, 21);

    expect(await names(response)).toEqual([]);
    expect(vi.mocked(pdf)).not.toHaveBeenCalled();
  });

  it("never renders the summary of a cancelled job", async () => {
    await startJob(230, 22, SUMMARY);
    await send({ id: 231, job: 22, zip: { op: "cancel" } });
    const response = await finishJob(232, 22);

    expect(response).toMatchObject({ error: expect.stringContaining("cancelled") });
    expect(vi.mocked(pdf)).not.toHaveBeenCalled();
  });
});

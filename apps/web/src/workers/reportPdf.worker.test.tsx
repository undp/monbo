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
        comments: {},
        run: RUN,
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
        comments: {},
        run: RUN,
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

    // One full PDF, one per farm (two) and one ZIP job farm.
    expect(vi.mocked(pdf)).toHaveBeenCalledTimes(4);
    for (const n of [0, 1, 2, 3]) expect(documentProps(n).countryAlerts).toEqual(ALERTS);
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
        comments: COMMENTS,
        run: RUN,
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

    // One full PDF, one per farm (two) and one ZIP job farm.
    expect(vi.mocked(pdf)).toHaveBeenCalledTimes(4);
    for (const n of [0, 1, 2, 3]) expect(documentProps(n).comments).toEqual(COMMENTS);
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
      comments: {},
      run: RUN,
    };

    await send({ id: 40, request: base });
    await send({ id: 41, request: { ...base, kind: "perFarm" } });

    expect(vi.mocked(pdf)).toHaveBeenCalledTimes(3);
    for (const n of [0, 1, 2]) expect(documentProps(n).run).toEqual(RUN);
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
        comments: {},
        run: RUN,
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
        comments: {},
        run: RUN,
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

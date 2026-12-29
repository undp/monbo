import type { AdminCategory, AdminLayer } from "@/interfaces/AdminLayer";
import type {
  AdminUploadFields,
  CustomUploadField,
  UploadField,
} from "@/interfaces/UploadField";
import defaultUploadFields from "./fixtures/defaultUploadFields.json";
import type { FarmData } from "@/interfaces/Farm";
import type {
  LayerAnalysisMapResults,
  MapData,
} from "@/interfaces/LayerAnalysis";
import type { AdminReports } from "@/interfaces/UploadReport";
import type { LayerCategory } from "@/interfaces/LayerCategory";
import type { AnalysisRun } from "@/utils/analysisRun";
import type { RuntimeConfig } from "@/config/runtime";
import type {
  FarmValidationStatus,
  ValidateFarmsResponse,
} from "@/interfaces/PolygonValidation";

// Typed test data: a field added to the API contract fails the type-check here,
// not in every test.

export const makeAnalysisRun = (
  overrides: Partial<AnalysisRun> = {},
): AnalysisRun => ({
  id: "3f0c2a7e-1b2d-4c3e-8f4a-5b6c7d8e9f01",
  analyzedAt: "2026-12-01T19:32:00.000Z",
  ...overrides,
});

export const makeFarm = (overrides: Partial<FarmData> = {}): FarmData => ({
  id: "F01",
  producer: "Ana Pérez",
  producerId: "P01",
  production: 100,
  productionPeriod: { start: "2024-11-25", end: "2024-11-25" },
  productionQuantityUnit: "kg",
  country: "CR",
  region: "Alajuela",
  cropType: "Café",
  association: null,
  documents: [],
  origin: null,
  attributes: {},
  polygon: {
    type: "point",
    areaEstimated: false,
    area: 10000,
    details: { center: { lat: 10.1, lng: -84.3 }, radius: 56.42 },
  },
  ...overrides,
});

export const makePolygonFarm = (overrides: Partial<FarmData> = {}): FarmData =>
  makeFarm({
    polygon: {
      type: "polygon",
      area: 67074.88,
      details: {
        center: { lat: 10.1445, lng: -84.3734 },
        parts: [
          {
            exterior: [
              { lat: 10.1453, lng: -84.3752 },
              { lat: 10.1461, lng: -84.3741 },
              { lat: 10.1432, lng: -84.3715 },
              { lat: 10.1453, lng: -84.3752 },
            ],
            holes: [],
          },
        ],
      },
    },
    ...overrides,
  });

const ring = (...points: [number, number][]) =>
  points.map(([lng, lat]) => ({ lng, lat }));

/** A farm of two parts, the first with a hole, as the API returns it. */
export const makeMultiPolygonFarm = (
  overrides: Partial<FarmData> = {}
): FarmData =>
  makeFarm({
    polygon: {
      type: "polygon",
      area: 1_100_000,
      details: {
        center: { lat: 0.0005, lng: 0.0005 },
        parts: [
          {
            exterior: ring([0, 0], [0.01, 0], [0.01, 0.01], [0, 0.01], [0, 0]),
            holes: [
              ring(
                [0.004, 0.004],
                [0.004, 0.006],
                [0.006, 0.006],
                [0.006, 0.004],
                [0.004, 0.004]
              ),
            ],
          },
          {
            exterior: ring([0.05, 0], [0.06, 0], [0.06, 0.01], [0.05, 0.01], [0.05, 0]),
            holes: [],
          },
        ],
      },
    },
    ...overrides,
  });

export const makeMap = (overrides: Partial<MapData> = {}): MapData => ({
  id: 1,
  name: "Global Forest Watch",
  alias: "GFW",
  availableCountriesCodes: ["CR"],
  baseline: 2020,
  categoryId: "deforestation",
  comparedAgainst: 2023,
  considerations: null,
  country: "CR",
  coverage: null,
  datasetReleaseDate: null,
  datasetVersion: null,
  periodEnd: null,
  periodStart: null,
  pixelSize: 30,
  references: [],
  resolution: null,
  source: null,
  updateFrequency: null,
  version: 1,
  ...overrides,
});

/** One layer's results: `values` maps each farm id to its deforestation (0-1). */
export const makeMapResults = (
  mapId: number,
  values: Record<string, number | null>,
  version = 1
): LayerAnalysisMapResults => ({
  mapId,
  version,
  farmResults: Object.entries(values).map(([farmId, value]) => ({
    farmId,
    value,
  })),
});

/** Polygon validation results with no inconsistencies. */
export const makeValidationResults = (
  statuses: Record<string, FarmValidationStatus>
): ValidateFarmsResponse => ({
  farmResults: Object.entries(statuses).map(([farmId, status]) => ({
    farmId,
    status,
  })),
  inconsistencies: [],
  countryAlerts: [],
});

/** The built-in deforestation category, as `GET /categories` returns it. */
export const makeCategory = (
  overrides: Partial<LayerCategory> = {}
): LayerCategory => ({
  id: "deforestation",
  name: { es: "Deforestación", en: "Deforestation" },
  description: {
    es: "Pérdida de bosque después de la línea base.",
    en: "Forest loss after the baseline.",
  },
  icon: "forest",
  color: "#c62828",
  polarity: "avoid",
  thresholdPercentage: 0,
  resultLabels: {
    ok: { es: "Libre de deforestación", en: "Deforestation-free" },
    flagged: { es: "Con deforestación", en: "With deforestation" },
  },
  temporal: true,
  ...overrides,
});

/** An agricultural frontier category: being outside the layer is the finding. */
export const makeFrontierCategory = (
  overrides: Partial<LayerCategory> = {}
): LayerCategory =>
  makeCategory({
    id: "agricultural_frontier",
    name: { es: "Frontera agrícola", en: "Agricultural frontier" },
    description: {
      es: "Zonas donde se permite la producción agropecuaria.",
      en: "Areas where farming is allowed.",
    },
    icon: "agriculture",
    color: "#a8741a",
    polarity: "required",
    thresholdPercentage: 5,
    resultLabels: {
      ok: {
        es: "Dentro de la frontera agrícola",
        en: "Inside the agricultural frontier",
      },
      flagged: {
        es: "Fuera de la frontera agrícola",
        en: "Outside the agricultural frontier",
      },
    },
    temporal: false,
    ...overrides,
  });

/** A category as `GET /admin/categories` lists it: the built-in deforestation. */
export const makeAdminCategory = (
  overrides: Partial<AdminCategory> = {}
): AdminCategory => ({
  ...makeCategory(),
  thresholdPercentage: null,
  enabled: true,
  layerCount: 0,
  publishedLayerCount: 0,
  ...overrides,
});

/** A layer as `GET /admin/layers` lists it: public, in deforestation. */
export const makeAdminLayer = (overrides: Partial<AdminLayer> = {}): AdminLayer => ({
  id: 0,
  category_id: "deforestation",
  category_issue: null,
  category_enabled: true,
  layer_issue: null,
  pixel_size: 30,
  baseline: 2020,
  compared_against: 2023,
  period_start: null,
  period_end: null,
  dataset_version: null,
  dataset_release_date: null,
  references: [],
  enabled: true,
  version: 1,
  raster_filename: "layer-0-v1.tif",
  has_raster: true,
  attributes: {
    en: {
      name: "IDEAM deforestation",
      alias: "IDEAM",
      coverage: null,
      source: null,
      resolution: null,
      updateFrequency: null,
    },
    es: {
      name: "Deforestación IDEAM",
      alias: "IDEAM",
      coverage: null,
      source: null,
      resolution: null,
      updateFrequency: null,
    },
  },
  considerations: { en: null, es: null },
  ...overrides,
});

export const makeRuntimeConfig = (
  overrides: Partial<RuntimeConfig> = {},
): RuntimeConfig => ({
  overlapThresholdPercentage: 0,
  deforestationThresholdPercentage: 0,
  monboVersion: "0.0.0-test",
  ...overrides,
});

/** A custom field as `GET /admin/fields` lists it: text, enabled, in the report. */
export const makeCustomField = (
  overrides: Partial<CustomUploadField> = {}
): CustomUploadField => ({
  kind: "custom",
  id: "certificac",
  type: "text",
  label: { es: "Certificación RFA", en: "RFA certification" },
  example: null,
  enabled: true,
  required: false,
  inReport: true,
  ...overrides,
});

/** `GET /admin/fields` for a country with the default fields and a readable file. */
export const makeAdminUploadFields = (
  overrides: Partial<AdminUploadFields> = {}
): AdminUploadFields => ({
  fields: structuredClone(defaultUploadFields) as unknown as UploadField[],
  isDefault: true,
  readable: true,
  errors: [],
  customFieldsMax: 10,
  availableBuiltins: [],
  ...overrides,
});

/** `GET /admin/reports`: the built-in report and `organico`, each with its own custom field. */
export const makeAdminReports = (
  overrides: Partial<AdminReports> = {}
): AdminReports => ({
  reports: [
    {
      id: "eudr",
      builtin: true,
      enabled: true,
      name: { es: "EUDR", en: "EUDR" },
      description: { es: "Informe EUDR", en: "EUDR report" },
      fields: [
        ...structuredClone(defaultUploadFields),
        makeCustomField(),
      ] as unknown as UploadField[],
    },
    {
      id: "organico",
      builtin: false,
      enabled: true,
      name: { es: "Orgánico", en: "Organic" },
      description: { es: "Informe orgánico", en: "Organic report" },
      fields: [
        ...structuredClone(defaultUploadFields),
        makeCustomField({
          id: "cert_org",
          label: { es: "Certificado orgánico", en: "Organic certificate" },
        }),
      ] as unknown as UploadField[],
    },
  ],
  catalogueErrors: [],
  errors: [],
  readable: true,
  reportsMax: 10,
  ...overrides,
});

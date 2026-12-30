// Example files for each way to upload farms. The static ones are in
// public/files/examples/{es,en}/ (generate-upload-examples.py makes them,
// uploadExamples.test.ts uploads them). The Excel and GeoJSON examples are generated
// in the browser; their default versions are test fixtures in
// src/test/fixtures/upload-examples/.

interface UploadExamples {
  /** Option 2: a Shapefile whose attributes carry the farms' data */
  shapefile: string;
  /** Option 3: a KML whose placemark names are the IDs */
  kml: string;
}

type Language = "es" | "en";

const FILES: Record<Language, UploadExamples> = {
  es: {
    shapefile: "ejemplo-parcelas-con-datos-shapefile.zip",
    kml: "ejemplo-parcelas-por-id.kml",
  },
  en: {
    shapefile: "example-farms-with-data-shapefile.zip",
    kml: "example-farms-by-id.kml",
  },
};

/** The static example files' paths in the user's language (Spanish by default). */
export const getUploadExamples = (locale: string): UploadExamples => {
  const language = locale === "en" ? "en" : "es";
  const files = FILES[language];
  return Object.fromEntries(
    Object.entries(files).map(([key, name]) => [
      key,
      `/files/examples/${language}/${name}`,
    ])
  ) as unknown as UploadExamples;
};

const EXAMPLE_NAMES: Record<
  "example" | "exampleGeo" | "exampleGeojson",
  Record<Language, string>
> = {
  example: {
    es: "ejemplo-parcelas-con-coordenadas",
    en: "example-farms-with-coordinates",
  },
  exampleGeo: {
    es: "ejemplo-datos-produccion-por-id",
    en: "example-production-data-by-id",
  },
  exampleGeojson: {
    es: "ejemplo-parcelas-con-datos",
    en: "example-farms-with-data",
  },
};

const EXAMPLE_EXTENSIONS = {
  example: "xlsx",
  exampleGeo: "xlsx",
  exampleGeojson: "geojson",
} as const;

/**
 * A generated example's file name for the country, in lower case:
 * `<name>-<cc>[-<report>].<ext>`. `report` is the id of a non-built-in report, as in
 * `ejemplo-parcelas-con-coordenadas-co-organico.xlsx`; null for the built-in one.
 */
export const exampleFileName = (
  file: keyof typeof EXAMPLE_NAMES,
  country: string,
  language: Language,
  report: string | null
): string => {
  const reportPart = report ? `-${report}` : "";
  return `${EXAMPLE_NAMES[file][language]}-${country.toLowerCase()}${reportPart}.${EXAMPLE_EXTENSIONS[file]}`;
};

// Example files for each way to upload farms. The geo files are static, in
// public/files/examples/{es,en}/ (generate-upload-examples.py makes them,
// uploadExamples.test.ts uploads them); the Excel examples are generated in the browser.

interface UploadExamples {
  /** Option 2: geo files whose attributes carry the farms' data */
  geojson: string;
  shapefile: string;
  /** Option 3: a KML whose placemark names are the IDs */
  kml: string;
}

type Language = "es" | "en";

const FILES: Record<Language, UploadExamples> = {
  es: {
    geojson: "ejemplo-fincas-con-datos.geojson",
    shapefile: "ejemplo-fincas-con-datos-shapefile.zip",
    kml: "ejemplo-fincas-por-id.kml",
  },
  en: {
    geojson: "example-farms-with-data.geojson",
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

const EXCEL_EXAMPLE_NAMES: Record<
  "example" | "exampleGeo",
  Record<Language, string>
> = {
  example: {
    es: "ejemplo-fincas-con-coordenadas",
    en: "example-farms-with-coordinates",
  },
  exampleGeo: {
    es: "ejemplo-datos-produccion-por-id",
    en: "example-production-data-by-id",
  },
};

/** An Excel example's file name for the country, in lower case: `<name>-<cc>.xlsx`. */
export const exampleFileName = (
  file: "example" | "exampleGeo",
  country: string,
  language: Language
): string => `${EXCEL_EXAMPLE_NAMES[file][language]}-${country.toLowerCase()}.xlsx`;

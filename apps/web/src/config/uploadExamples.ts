// Example files for each way to upload farms. The static ones are in
// public/files/examples/{es,en}/ (generate-upload-examples.py makes them,
// uploadExamples.test.ts uploads them). The Excel and GeoJSON examples are generated
// in the browser; the static GeoJSON stays as the reference they must match.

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

const EXAMPLE_NAMES: Record<
  "example" | "exampleGeo" | "exampleGeojson",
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
  exampleGeojson: {
    es: "ejemplo-fincas-con-datos",
    en: "example-farms-with-data",
  },
};

const EXAMPLE_EXTENSIONS = {
  example: "xlsx",
  exampleGeo: "xlsx",
  exampleGeojson: "geojson",
} as const;

/** A generated example's file name for the country, in lower case: `<name>-<cc>.<ext>`. */
export const exampleFileName = (
  file: keyof typeof EXAMPLE_NAMES,
  country: string,
  language: Language
): string =>
  `${EXAMPLE_NAMES[file][language]}-${country.toLowerCase()}.${EXAMPLE_EXTENSIONS[file]}`;

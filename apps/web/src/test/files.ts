import { readFileSync } from "node:fs";
import path from "node:path";

// Vitest runs from apps/web (pnpm --dir apps/web test).
const PUBLIC_DIR = path.join(process.cwd(), "public");

/** The bytes of a file the app serves from `public/`, e.g. "files/x.xlsx". */
export const readPublicFile = (relativePath: string): Uint8Array =>
  new Uint8Array(readFileSync(path.join(PUBLIC_DIR, relativePath)));

const EXAMPLE_FIXTURES_DIR = path.join(
  process.cwd(),
  "src",
  "test",
  "fixtures",
  "upload-examples"
);

const EXAMPLE_FIXTURES = {
  es: {
    excel: "ejemplo-parcelas-con-coordenadas.xlsx",
    geoExcel: "ejemplo-datos-produccion-por-id.xlsx",
    geojson: "ejemplo-parcelas-con-datos.geojson",
  },
  en: {
    excel: "example-farms-with-coordinates.xlsx",
    geoExcel: "example-production-data-by-id.xlsx",
    geojson: "example-farms-with-data.geojson",
  },
} as const;

/** A generated example with the default fields, as it was when it was static: the reference to match. */
export const readExampleFixture = (
  locale: "es" | "en",
  example: "excel" | "geoExcel" | "geojson"
): Uint8Array =>
  new Uint8Array(
    readFileSync(
      path.join(EXAMPLE_FIXTURES_DIR, locale, EXAMPLE_FIXTURES[locale][example])
    )
  );

const TEMPLATE_FIXTURES_DIR = path.join(
  process.cwd(),
  "src",
  "test",
  "fixtures",
  "upload-templates"
);

/** The default upload template as it was before per-country fields: a test fixture. */
export const readTemplateFixture = (
  locale: string,
  variant: "coordinates" | "geo" = "coordinates"
): Uint8Array =>
  new Uint8Array(
    readFileSync(
      path.join(
        TEMPLATE_FIXTURES_DIR,
        `m1-upload-file-template${variant === "geo" ? "-geo" : ""}-${locale}.xlsx`
      )
    )
  );

/**
 * Bytes as the browser's File, as an <input type="file"> would give them. Built in
 * the test environment so jsdom's FileReader can read it.
 */
export const toFile = (bytes: Uint8Array | ArrayBuffer, name: string): File =>
  new File([bytes as BlobPart], name);

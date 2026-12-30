import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import JSZip from "jszip";
import { describe, expect, it } from "vitest";
import { exampleFileName, getUploadExamples } from "./uploadExamples";

const root = process.cwd();
const staticDir = path.join(root, "public", "files", "examples", "es");
const fixturesDir = path.join(root, "src", "test", "fixtures", "upload-examples", "es");

describe("Spanish upload examples", () => {
  it("links the static examples under their parcelas names, and the files exist", () => {
    const { shapefile, kml } = getUploadExamples("es");
    expect(shapefile).toBe("/files/examples/es/ejemplo-parcelas-con-datos-shapefile.zip");
    expect(kml).toBe("/files/examples/es/ejemplo-parcelas-por-id.kml");
    expect(existsSync(path.join(root, "public", shapefile))).toBe(true);
    expect(existsSync(path.join(root, "public", kml))).toBe(true);
  });

  it("names the generated examples with the country in lower case", () => {
    expect(exampleFileName("example", "CO", "es", null)).toBe(
      "ejemplo-parcelas-con-coordenadas-co.xlsx"
    );
    expect(exampleFileName("exampleGeojson", "CO", "es", null)).toBe(
      "ejemplo-parcelas-con-datos-co.geojson"
    );
  });

  it("puts a non-built-in report's id after the country", () => {
    expect(exampleFileName("example", "CO", "es", "organico")).toBe(
      "ejemplo-parcelas-con-coordenadas-co-organico.xlsx"
    );
  });

  it("has no served example or fixture named with fincas", () => {
    expect(readdirSync(staticDir).filter((name) => /fincas/.test(name))).toEqual([]);
    expect(readdirSync(fixturesDir).filter((name) => /fincas/.test(name))).toEqual([]);
  });

  it("names the KML document Parcelas de ejemplo", () => {
    const kml = readFileSync(path.join(staticDir, "ejemplo-parcelas-por-id.kml"), "utf8");
    expect(kml).toContain("<name>Parcelas de ejemplo (unidas por ID al Excel)</name>");
  });

  it("names the Shapefile layers parcelas_poligonos and parcelas_puntos", async () => {
    const zip = await JSZip.loadAsync(
      readFileSync(path.join(staticDir, "ejemplo-parcelas-con-datos-shapefile.zip"))
    );
    const names = Object.keys(zip.files);
    expect(names.length).toBeGreaterThan(0);
    expect(
      names.every((n) => n.startsWith("parcelas_poligonos.") || n.startsWith("parcelas_puntos."))
    ).toBe(true);
  });
});

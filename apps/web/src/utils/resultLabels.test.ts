// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from "vitest";
import type { TFunction } from "i18next";
import { setRuntimeConfig } from "@/config/runtime";
import { createTestI18n } from "@/test/i18n";
import {
  makeCategory,
  makeFrontierCategory,
  makeRuntimeConfig,
} from "@/test/factories";
import { layerResultText } from "./resultLabels";

const tFor = async (locale: "es" | "en") =>
  (await createTestI18n(locale)).getFixedT(locale) as TFunction;

beforeEach(() => {
  setRuntimeConfig(makeRuntimeConfig({
    deforestationThresholdPercentage: 2,
    overlapThresholdPercentage: 1,
  }));
});

describe("layerResultText", () => {
  const deforestation = makeCategory({ thresholdPercentage: 2 });
  const frontier = makeFrontierCategory();

  it("names each class of an avoid category, in Spanish", async () => {
    const t = await tFor("es");
    expect(layerResultText(0, deforestation, t, "es", null, false)).toBe("Libre de deforestación");
    // Below the threshold is ok, without a percentage (D16).
    expect(layerResultText(0.005, deforestation, t, "es", null, false)).toBe(
      "Libre de deforestación"
    );
    expect(layerResultText(0.05, deforestation, t, "es", null, false)).toBe(
      "5% del área · Con deforestación"
    );
    expect(layerResultText(null, deforestation, t, "es", null, false)).toBe("Sin dato");
    expect(layerResultText(undefined, deforestation, t, "es", null, false)).toBe("Sin dato");
  });

  it("shows how much of the farm is inside a required category's layer", async () => {
    const t = await tFor("es");
    expect(layerResultText(0.82, frontier, t, "es", null, false)).toBe(
      "82% dentro · Fuera de la frontera agrícola"
    );
    expect(layerResultText(0.96, frontier, t, "es", null, false)).toBe(
      "Dentro de la frontera agrícola"
    );
  });

  it("uses the category's English texts", async () => {
    const t = await tFor("en");
    expect(layerResultText(0.82, frontier, t, "en", null, false)).toBe(
      "82% inside · Outside the agricultural frontier"
    );
    expect(layerResultText(null, frontier, t, "en", null, false)).toBe("No data");
  });

  it("never shows a flagged finding as 0% with a threshold of 0", async () => {
    const t = await tFor("es");
    const strict = makeCategory({ thresholdPercentage: 0 });
    const strictFrontier = makeFrontierCategory({ thresholdPercentage: 0 });
    // 0.04% of the farm: flagged, too small for one decimal.
    expect(layerResultText(0.0004, strict, t, "es", null, false)).toBe("< 0,1% del área · Con deforestación");
    expect(layerResultText(0.00049, strict, t, "es", null, false)).toBe(
      "< 0,1% del área · Con deforestación"
    );
    // Its required mirror: all but 0.04% of the farm inside the frontier.
    expect(layerResultText(0.9996, strictFrontier, t, "es", null, false)).toBe(
      "> 99,9% dentro · Fuera de la frontera agrícola"
    );
    // At the display resolution and above, the percentage itself.
    expect(layerResultText(0.001, strict, t, "es", null, false)).toBe("0,1% del área · Con deforestación");
    expect(layerResultText(0.0123, strict, t, "es", null, false)).toBe("1,2% del área · Con deforestación");
    // Nothing at all is ok, not "< 0,1%".
    expect(layerResultText(0, strict, t, "es", null, false)).toBe("Libre de deforestación");
    expect(layerResultText(1, strictFrontier, t, "es", null, false)).toBe(
      "Dentro de la frontera agrícola"
    );
    const en = await tFor("en");
    expect(layerResultText(0.0004, strict, en, "en", null, false)).toBe(
      "< 0.1% of the area · With deforestation"
    );
  });

  it("a flagged point shows only its label", async () => {
    const t = await tFor("es");
    const strict = makeCategory({ thresholdPercentage: 0 });
    const strictFrontier = makeFrontierCategory({ thresholdPercentage: 0 });
    expect(layerResultText(0.0004, strict, t, "es", null, true)).toBe(
      "Con deforestación"
    );
    expect(layerResultText(0.9996, strictFrontier, t, "es", null, true)).toBe(
      "Fuera de la frontera agrícola"
    );
  });

  it("a flagged polygon says the share of its area", async () => {
    const strict = makeCategory({ thresholdPercentage: 0 });
    expect(layerResultText(0.0123, strict, await tFor("es"), "es", null, false)).toBe(
      "1,2% del área · Con deforestación"
    );
    expect(layerResultText(0.0123, strict, await tFor("en"), "en", null, false)).toBe(
      "1.2% of the area · With deforestation"
    );
  });

  it("reads the other classes the same for a point and a polygon", async () => {
    const t = await tFor("es");
    const scale = { farmArea: 40, pixelSize: 30 };
    for (const isPoint of [true, false]) {
      expect(layerResultText(0, deforestation, t, "es", null, isPoint)).toBe(
        "Libre de deforestación"
      );
      expect(layerResultText(null, deforestation, t, "es", null, isPoint)).toBe(
        "Sin dato"
      );
      expect(layerResultText(0.5, deforestation, t, "es", scale, isPoint)).toBe(
        "No evaluable a 30 m"
      );
    }
  });
});


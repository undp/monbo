import { render, screen } from "@testing-library/react";
import { I18nextProvider } from "react-i18next";
import { describe, expect, it } from "vitest";
import { FLOW_RESULT_PILL } from "@/components/page/flow/flowTable";
import { makeCategory } from "@/test/factories";
import { createTestI18n } from "@/test/i18n";
import { categoryRule } from "@/utils/layerResults";
import { LayerResultPill } from "./LayerResultPill";

const category = makeCategory({ thresholdPercentage: 2 });
const rule = categoryRule(category);
const toRgb = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16));
  return `rgb(${r}, ${g}, ${b})`;
};
const bigFarm = { farmArea: 10000, pixelSize: 30 };

const renderPill = async (
  value: number | null,
  scale: { farmArea: number; pixelSize: number } = bigFarm
) => {
  const i18n = await createTestI18n("es");
  render(
    <I18nextProvider i18n={i18n}>
      <LayerResultPill
        value={value}
        category={category}
        rule={rule}
        scale={scale}
        isPoint={false}
      />
    </I18nextProvider>
  );
};

describe("LayerResultPill", () => {
  it("flags a value over the threshold, in the flagged colors", async () => {
    await renderPill(0.05);

    const pill = screen.getByText("5% del área · Con deforestación").closest(".MuiChip-root")!;
    expect(getComputedStyle(pill).backgroundColor).toBe(toRgb(FLOW_RESULT_PILL.flagged.backgroundColor));
  });

  it("marks a value at or below the threshold as free, with a check", async () => {
    await renderPill(0.01);

    const pill = screen.getByText("Libre de deforestación").closest(".MuiChip-root")!;
    expect(pill.querySelector("svg")).not.toBeNull();
  });

  it("reads a missing value as no data", async () => {
    await renderPill(null);

    expect(screen.getByText("Sin dato")).toBeTruthy();
  });

  it("reads a farm smaller than a pixel as not assessable, whatever its value", async () => {
    await renderPill(0.9, { farmArea: 100, pixelSize: 30 });

    expect(screen.queryByText(/Con deforestación/)).toBeNull();
    expect(screen.queryByText("Libre de deforestación")).toBeNull();
    const pill = screen.getByText(/30 m/).closest(".MuiChip-root")!;
    expect(getComputedStyle(pill).backgroundColor).toBe(toRgb(FLOW_RESULT_PILL.unknown.backgroundColor));
  });
});

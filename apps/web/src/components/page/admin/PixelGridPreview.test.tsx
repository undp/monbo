import { render } from "@testing-library/react";
import { I18nextProvider } from "react-i18next";
import { describe, expect, it } from "vitest";
import { makeCategory } from "@/test/factories";
import { createTestI18n } from "@/test/i18n";
import { PixelGridPreview } from "./PixelGridPreview";

const renderGrid = async () => {
  const i18n = await createTestI18n("en");
  return render(
    <I18nextProvider i18n={i18n}>
      <PixelGridPreview category={makeCategory({ color: "#1B5E20", polarity: "avoid" })} />
    </I18nextProvider>
  );
};

describe("PixelGridPreview legend", () => {
  it("draws the 1-pixel swatch with the grid's opacity, not a solid fill", async () => {
    const { container } = await renderGrid();
    const swatch = container.querySelector('[data-legend="one"]') as HTMLElement;
    const gridOne = container.querySelector('rect[data-value="1"]') as SVGElement;
    expect(gridOne.getAttribute("fill-opacity")).toBe("0.25");
    expect(getComputedStyle(swatch).backgroundColor).toBe("rgba(27, 94, 32, 0.25)");
  });

  it("hatches the finding swatch in the SVG pattern's direction", async () => {
    const { container } = await renderGrid();
    const swatch = container.querySelector('[data-legend="finding"]') as HTMLElement;
    expect(getComputedStyle(swatch).backgroundImage).toContain("-45deg");
  });
});

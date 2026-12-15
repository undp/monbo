import { render, screen } from "@testing-library/react";
import { I18nextProvider } from "react-i18next";
import { describe, expect, it } from "vitest";
import { makeCategory, makeFrontierCategory } from "@/test/factories";
import { createTestI18n } from "@/test/i18n";
import { PixelGridPreview } from "./PixelGridPreview";

const renderGrid = async (
  category = makeCategory({ color: "#1B5E20", polarity: "avoid" })
) => {
  const i18n = await createTestI18n("en");
  return render(
    <I18nextProvider i18n={i18n}>
      <PixelGridPreview category={category} />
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

describe("PixelGridPreview result", () => {
  it("states the part on 0-pixels and reads the chip as the app does, with the part inside", async () => {
    await renderGrid(makeFrontierCategory());
    const percent = (pattern: RegExp) =>
      Number(screen.getByText(pattern).textContent?.match(pattern)?.[1]);
    const outside = percent(/part of the farm on 0-pixels, ([\d.]+)%/);
    const inside = percent(/^([\d.]+)% inside · /);
    expect(outside).toBeGreaterThan(0);
    expect(outside).not.toBe(inside);
    expect(inside + outside).toBeCloseTo(100, 0);
  });
});

import { fireEvent, render, screen } from "@testing-library/react";
import { I18nextProvider } from "react-i18next";
import { describe, expect, it, vi } from "vitest";
import { createTestI18n, type TestLocale } from "@/test/i18n";
import { router } from "@/test/navigation";
import { SubsetBanner } from "./SubsetBanner";

const renderBanner = async (
  locale: TestLocale,
  subset: "valid" | "all",
  notValidIds: string[],
  onSeePolygons = vi.fn()
) => {
  const i18n = await createTestI18n(locale);
  render(
    <I18nextProvider i18n={i18n}>
      <SubsetBanner
        count={7}
        validation={{
          subset,
          onSubsetChange: vi.fn(),
          validCount: 7,
          allCount: 7 + notValidIds.length,
          notValidIds,
          geometryErrorIds: [],
        }}
        onSeePolygons={onSeePolygons}
      />
    </I18nextProvider>
  );
  return onSeePolygons;
};

describe("SubsetBanner", () => {
  it("opens the inconsistent tab from the left-out polygons", async () => {
    await renderBanner("es", "valid", ["F05", "F06", "F10"]);
    expect(
      screen.getByText(/F05, F06, F10 quedan fuera porque no pasaron la validación\./)
    ).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Validarlos ahora" }));
    expect(router.push).toHaveBeenCalledWith("/polygons-validation?status=inconsistent");
  });

  it("uses the singular for one polygon", async () => {
    await renderBanner("es", "valid", ["F05"]);
    expect(screen.getByRole("button", { name: "Validarlo ahora" })).toBeTruthy();
  });

  it("opens the inconsistent tab in the current language", async () => {
    await renderBanner("en", "valid", ["F05", "F06", "F10"]);
    fireEvent.click(screen.getByRole("button", { name: "Validate them now" }));
    expect(router.push).toHaveBeenCalledWith(
      "/en/polygons-validation?status=inconsistent"
    );
  });

  it("offers no link when every polygon is chosen", async () => {
    const onSeePolygons = await renderBanner("es", "all", ["F05", "F06"]);
    expect(screen.queryByText(/quedan fuera/)).toBeNull();
    expect(screen.queryByRole("button", { name: /Validarlos? ahora/ })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Ver polígonos" }));
    expect(onSeePolygons).toHaveBeenCalledTimes(1);
  });
});

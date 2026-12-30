import { render, screen, within } from "@testing-library/react";
import { I18nextProvider } from "react-i18next";
import { describe, expect, it } from "vitest";
import { DataContext, type DataContextValue } from "@/context/DataContext";
import { createTestI18n } from "@/test/i18n";
import { makeDataContext } from "@/test/renderWithData";
import { defaultUploadFields, makeReport } from "@/test/uploadFields";
import { ReportTypeSection } from "./ReportTypeSection";

const eudr = makeReport(defaultUploadFields);
const organic = makeReport(defaultUploadFields, {
  id: "organico",
  builtin: false,
  name: { es: "Orgánico", en: "Organic" },
});

const renderSection = async (
  overrides: Partial<DataContextValue>,
  props: { disabled?: boolean } = {},
  locale: "es" | "en" = "es"
) => {
  const i18n = await createTestI18n(locale);
  render(
    <I18nextProvider i18n={i18n}>
      <DataContext.Provider
        value={makeDataContext({ selectedCountry: "CO", ...overrides })}
      >
        <ReportTypeSection {...props} />
      </DataContext.Provider>
    </I18nextProvider>
  );
};

describe("ReportTypeSection", () => {
  it.each([
    ["a single report", [eudr]],
    ["unknown reports", null],
  ])("renders nothing with %s", async (_name, uploadReports) => {
    await renderSection({ uploadReports });

    expect(screen.queryByRole("region")).toBeNull();
    expect(screen.queryByRole("combobox")).toBeNull();
  });

  it("holds the select under its title and subtitle", async () => {
    await renderSection({ uploadReports: [eudr, organic], selectedReportId: "organico" });

    const section = screen.getByRole("region", {
      name: "¿Qué tipo de informe quieres generar?",
    });
    expect(
      within(section).getByText("Define qué datos pide la plantilla y qué muestra el PDF.")
    ).toBeTruthy();
    expect(
      within(section).getByRole("combobox", { name: "Tipo de informe" }).textContent
    ).toBe("Orgánico");
  });

  it("disables the select when the step is disabled", async () => {
    await renderSection({ uploadReports: [eudr, organic] }, { disabled: true });

    expect(
      screen.getByRole("combobox", { name: "Tipo de informe" }).getAttribute("aria-disabled")
    ).toBe("true");
  });

  it("speaks English", async () => {
    await renderSection({ uploadReports: [eudr, organic] }, {}, "en");

    expect(
      screen.getByRole("region", { name: "Which type of report do you want to create?" })
    ).toBeTruthy();
    expect(screen.getByRole("combobox", { name: "Report type" })).toBeTruthy();
  });
});

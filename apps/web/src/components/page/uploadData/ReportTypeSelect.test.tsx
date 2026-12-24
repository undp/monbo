import { fireEvent, render, screen, within } from "@testing-library/react";
import { I18nextProvider } from "react-i18next";
import { describe, expect, it } from "vitest";
import { DataContext, type DataContextValue } from "@/context/DataContext";
import { createTestI18n } from "@/test/i18n";
import { makeDataContext } from "@/test/renderWithData";
import { defaultUploadFields, makeReport } from "@/test/uploadFields";
import { ReportTypeSelect } from "./ReportTypeSelect";

const eudr = makeReport(defaultUploadFields, {
  description: { es: "Cumple el EUDR.", en: "Meets the EUDR." },
});
const organic = makeReport(defaultUploadFields, {
  id: "organico",
  builtin: false,
  name: { es: "Orgánico", en: "Organic" },
  description: { es: "Para café orgánico.", en: "For organic coffee." },
});

const renderSelect = async (
  overrides: Partial<DataContextValue>,
  locale: "es" | "en" = "es"
) => {
  const context = makeDataContext({ selectedCountry: "CO", ...overrides });
  const i18n = await createTestI18n(locale);
  render(
    <I18nextProvider i18n={i18n}>
      <DataContext.Provider value={context}>
        <ReportTypeSelect />
      </DataContext.Provider>
    </I18nextProvider>
  );
  return context;
};

describe("ReportTypeSelect", () => {
  it("renders nothing with a single report", async () => {
    await renderSelect({ uploadReports: [eudr] });

    expect(screen.queryByRole("combobox")).toBeNull();
  });

  it("renders nothing while the reports are unknown", async () => {
    await renderSelect({ uploadReports: null });

    expect(screen.queryByRole("combobox")).toBeNull();
  });

  it("lists the reports, shows the chosen description and chooses another", async () => {
    const context = await renderSelect({
      uploadReports: [eudr, organic],
      selectedReportId: "organico",
    });

    const select = screen.getByRole("combobox", { name: "Tipo de informe" });
    expect(select.textContent).toBe("Orgánico");
    expect(screen.getByText("Para café orgánico.")).toBeTruthy();

    fireEvent.mouseDown(select);
    const options = within(screen.getByRole("listbox")).getAllByRole("option");
    expect(options.map((option) => option.textContent)).toEqual(["EUDR", "Orgánico"]);
    fireEvent.click(options[0]);

    expect(context.setSelectedReportId).toHaveBeenCalledWith("eudr");
  });

  it("falls back to the built-in report when none is chosen", async () => {
    await renderSelect({ uploadReports: [eudr, organic], selectedReportId: null });

    expect(screen.getByRole("combobox", { name: "Tipo de informe" }).textContent).toBe(
      "EUDR"
    );
    expect(screen.getByText("Cumple el EUDR.")).toBeTruthy();
  });

  it("speaks English", async () => {
    await renderSelect(
      { uploadReports: [eudr, organic], selectedReportId: "organico" },
      "en"
    );

    const select = screen.getByRole("combobox", { name: "Report type" });
    expect(select.textContent).toBe("Organic");
    expect(screen.getByText("For organic coffee.")).toBeTruthy();
  });
});

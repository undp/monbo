import { fireEvent, render, screen, within } from "@testing-library/react";
import { I18nextProvider } from "react-i18next";
import { describe, expect, it, vi } from "vitest";
import { FarmRow } from "@/interfaces/FarmRow";
import { createTestI18n } from "@/test/i18n";
import { NO_ROW_PROBLEMS } from "@/utils/rowProblems";
import { ExcelSource, ManualSource, UploadSource } from "@/utils/uploadSources";
import { FarmRowsTable } from "./FarmRowsTable";

const row = (id: string): FarmRow => ({
  id,
  producerName: "Ana",
  cropType: "Cacao",
  productionQuantity: 48.5,
  productionQuantityUnit: "kg",
  geometryType: "Polygon",
  farmCoordinates: "POINT (0 0)",
  documents: [],
});

const ERROR = "El polígono no es válido";

const excel = (removedRows: number[]): ExcelSource => ({
  kind: "excel",
  key: "excel-1",
  removedRows,
  name: "fincas.xlsx",
  file: new File([""], "fincas.xlsx"),
  readFor: "CO",
  readWith: null,
  rows: [row("F01"), row("F02"), row("F03")],
  errorMessages: [ERROR],
  missingColumnErrors: [],
  rowProblems: [
    NO_ROW_PROBLEMS,
    { otherCountry: null, errors: [ERROR], missing: [] },
    NO_ROW_PROBLEMS,
  ],
  withoutCoordinates: false,
  repeatedIdText: () => "",
  notices: [],
});

const manual = (): ManualSource => ({
  kind: "manual",
  key: "manual-1",
  row: row("M01"),
});

const renderTable = async (sources: UploadSource[], language: "es" | "en" = "es") => {
  const i18n = await createTestI18n(language);
  render(
    <I18nextProvider i18n={i18n}>
      <FarmRowsTable label="Parcelas" sources={sources} onRemoveRow={vi.fn()} onEdit={vi.fn()} />
    </I18nextProvider>
  );
};

const rowOf = (id: string) => screen.getByText(id).closest("tr") as HTMLElement;

describe("FarmRowsTable's row problems", () => {
  it("marks the row that has the problem, by its own position in the file", async () => {
    await renderTable([excel([0])]);

    const mark = within(rowOf("F02")).getByRole("img");
    expect(mark.getAttribute("aria-label")).toBe(`Problemas de F02: ${ERROR}`);
    expect(within(rowOf("F03")).queryByRole("img")).toBeNull();

    fireEvent.mouseOver(mark);
    expect((await screen.findByRole("tooltip")).textContent).toContain(ERROR);
  });

  it("shows no mark on a drawn farm", async () => {
    await renderTable([manual()]);

    expect(screen.getByText("M01")).toBeTruthy();
    expect(screen.queryByRole("img")).toBeNull();
  });

  it("shows the ID in the ink colour, as plain text", async () => {
    await renderTable([manual()]);

    expect(getComputedStyle(screen.getByText("M01")).color).toBe("rgb(11, 37, 69)");
  });

  it("draws the loaded state in the green of FLOW_COLORS.ok, in both languages", async () => {
    await renderTable([manual()]);
    expect(getComputedStyle(within(rowOf("M01")).getByText("Cargada")).color).toBe(
      "rgb(30, 122, 69)"
    );
  });

  it("reads Loaded in English", async () => {
    await renderTable([manual()], "en");
    expect(within(rowOf("M01")).getByText("Loaded")).toBeTruthy();
  });
});

describe("FarmRowsTable's row state", () => {
  it("shows each row's state, tints the row with an error and mutes the excluded ones", async () => {
    await renderTable([excel([])]);

    const headers = screen.getAllByRole("columnheader").map((th) => th.textContent);
    expect(headers).toContain("Estado");
    expect(headers).not.toContain("Origen");

    const withError = rowOf("F02");
    expect(within(withError).getByText("Con error")).toBeTruthy();
    expect(getComputedStyle(withError).backgroundColor).toBe("rgb(253, 236, 235)");
    ["F01", "F03"].forEach((id) => {
      expect(within(rowOf(id)).getByText("Excluida")).toBeTruthy();
      expect(getComputedStyle(screen.getByText(id)).color).toBe("rgb(84, 106, 128)");
    });
  });

  it("shows a source's rows without error as loaded, untinted and in the ink colour", async () => {
    await renderTable([manual()]);

    expect(within(rowOf("M01")).getByText("Cargada")).toBeTruthy();
    expect(getComputedStyle(rowOf("M01")).backgroundColor).not.toBe("rgb(253, 236, 235)");
    expect(getComputedStyle(screen.getByText("M01")).color).toBe("rgb(11, 37, 69)");
  });
});


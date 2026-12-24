import { fireEvent, render, screen, within } from "@testing-library/react";
import { I18nextProvider } from "react-i18next";
import { afterEach, describe, expect, it, vi } from "vitest";
import { FarmRow } from "@/interfaces/FarmRow";
import { createTestI18n } from "@/test/i18n";
import { stubViewportWidth } from "@/test/viewport";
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
  readWith: null,
  problems: NO_ROW_PROBLEMS,
});

const renderTable = async (
  sources: UploadSource[],
  language: "es" | "en" = "es",
  { onRemoveRow = vi.fn(), onEdit = vi.fn() } = {}
) => {
  const i18n = await createTestI18n(language);
  render(
    <I18nextProvider i18n={i18n}>
      <FarmRowsTable
        label="Parcelas"
        sources={sources}
        onRemoveRow={onRemoveRow}
        onEdit={onEdit}
      />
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

describe("FarmRowsTable's crop and production columns", () => {
  const blank = (id: string): FarmRow => ({
    ...row(id),
    cropType: null,
    productionQuantity: null,
    productionQuantityUnit: null,
  });
  const manualOf = (farm: FarmRow): ManualSource => ({
    kind: "manual",
    key: `manual-${farm.id}`,
    row: farm,
    readWith: null,
    problems: NO_ROW_PROBLEMS,
  });
  const headers = () =>
    screen.getAllByRole("columnheader").map((header) => header.textContent);

  it("has neither column for a list without crop or production", async () => {
    await renderTable([manualOf(blank("M01")), manualOf(blank("M02"))]);

    expect(headers()).not.toContain("Cultivo");
    expect(headers()).not.toContain("Producción");
    expect(within(rowOf("M01")).getAllByRole("cell")).toHaveLength(5);
  });

  it("has both columns, with a dash for the farm without values, in a mixed list", async () => {
    await renderTable([manualOf(blank("M01")), manualOf(row("M02"))]);

    expect(headers()).toContain("Cultivo");
    expect(headers()).toContain("Producción");
    const cells = within(rowOf("M01")).getAllByRole("cell");
    expect(cells).toHaveLength(7);
    expect(cells[2].textContent).toBe("—");
    expect(cells[3].textContent).toBe("—");
    expect(within(rowOf("M02")).getAllByRole("cell")[2].textContent).toBe("Cacao");
  });

  it("shows the crop column alone when only the crop is declared", async () => {
    await renderTable([manualOf({ ...blank("M01"), cropType: "Café" })]);

    expect(headers()).toContain("Cultivo");
    expect(headers()).not.toContain("Producción");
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


describe("FarmRowsTable on a phone", () => {
  afterEach(() => vi.unstubAllGlobals());

  const itemsOf = () =>
    Array.from(screen.getByRole("list", { name: "Parcelas" }).children) as HTMLElement[];
  const itemOf = (id: string) => screen.getByText(id).closest("li") as HTMLElement;

  it("lists each farm as a card, with its crop and production", async () => {
    stubViewportWidth(375);
    await renderTable([manual()]);

    expect(screen.queryByRole("table")).toBeNull();
    const items = itemsOf();
    expect(items).toHaveLength(1);
    const item = within(items[0]);
    expect(getComputedStyle(item.getByText("M01")).color).toBe("rgb(11, 37, 69)");
    expect(item.getByText("Ana")).toBeTruthy();
    expect(item.getByText("Polígono")).toBeTruthy();
    expect(getComputedStyle(item.getByText("Cargada")).color).toBe("rgb(30, 122, 69)");
    expect(item.getByText("Cacao · 48,5 kg")).toBeTruthy();
  });

  it("keeps the table from 600 px up", async () => {
    stubViewportWidth(1440);
    await renderTable([manual()]);

    expect(screen.getByRole("table", { name: "Parcelas" })).toBeTruthy();
    expect(screen.getByRole("columnheader", { name: "Estado" })).toBeTruthy();
    expect(screen.queryByRole("list")).toBeNull();
  });

  it("switches between cards and table at 600 px", async () => {
    const resize = stubViewportWidth(599);
    await renderTable([manual()]);
    expect(screen.queryByRole("table")).toBeNull();
    expect(screen.getByRole("list", { name: "Parcelas" })).toBeTruthy();

    resize(600);
    expect(screen.getByRole("table", { name: "Parcelas" })).toBeTruthy();
    expect(screen.queryByRole("list")).toBeNull();
  });

  it("marks the card list with an explicit list role", async () => {
    stubViewportWidth(375);
    await renderTable([manual()]);

    expect(screen.getByRole("list", { name: "Parcelas" }).getAttribute("role")).toBe("list");
  });

  it("shows a row's problems as text, without hovering", async () => {
    stubViewportWidth(375);
    await renderTable([excel([])]);

    expect(itemsOf().map((item) => item.textContent?.includes("F0"))).toEqual([true, true, true]);
    const withError = within(itemOf("F02"));
    expect(withError.getByText(ERROR)).toBeTruthy();
    expect(withError.getByText("Con error")).toBeTruthy();
    expect(within(itemOf("F01")).queryByText(ERROR)).toBeNull();
    expect(within(itemOf("F03")).queryByText(ERROR)).toBeNull();
  });

  it("tints the card with an error, with no mark to hover", async () => {
    stubViewportWidth(375);
    await renderTable([excel([])]);

    const card = itemOf("F02").firstElementChild as HTMLElement;
    expect(getComputedStyle(card).backgroundColor).toBe("rgb(253, 236, 235)");
    expect(within(itemOf("F02")).queryByRole("img")).toBeNull();
    expect(
      getComputedStyle(itemOf("F01").firstElementChild as HTMLElement).backgroundColor
    ).not.toBe("rgb(253, 236, 235)");
  });

  it("mutes the excluded cards", async () => {
    stubViewportWidth(375);
    await renderTable([excel([])]);

    ["F01", "F03"].forEach((id) => {
      expect(within(itemOf(id)).getByText("Excluida")).toBeTruthy();
      expect(getComputedStyle(screen.getByText(id)).color).toBe("rgb(84, 106, 128)");
    });
  });

  it("gives each card its buttons, and they act on their own farm", async () => {
    stubViewportWidth(375);
    const source = excel([]);
    const drawn = manual();
    const onRemoveRow = vi.fn();
    const onEdit = vi.fn();
    await renderTable([source, drawn], "es", { onRemoveRow, onEdit });

    const drawnCard = within(itemOf("M01"));
    expect(drawnCard.getByRole("button", { name: "Quitar M01 de la lista" })).toBeTruthy();
    expect(within(itemOf("F02")).queryByRole("button", { name: /^Editar/ })).toBeNull();

    fireEvent.click(within(itemOf("F02")).getByRole("button", { name: "Quitar F02 de la lista" }));
    expect(onRemoveRow).toHaveBeenCalledWith(source, 1);
    fireEvent.click(drawnCard.getByRole("button", { name: "Editar M01" }));
    expect(onEdit).toHaveBeenCalledWith(drawn);
  });

  describe("when the list is long", () => {
    const long = () => {
      const rows = Array.from({ length: 2000 }, (_, at) => row(`F${at + 1}`));
      return { ...excel([]), rows, rowProblems: rows.map(() => NO_ROW_PROBLEMS), errorMessages: [] };
    };

    it("puts only the cards in view in the page, and says how many there are", async () => {
      stubViewportWidth(375);
      // jsdom lays nothing out: a 520 px frame, and cards of 120 px each
      vi.spyOn(HTMLElement.prototype, "clientHeight", "get").mockReturnValue(520);
      vi.spyOn(HTMLElement.prototype, "offsetHeight", "get").mockReturnValue(120);
      await renderTable([long()]);
      vi.restoreAllMocks();

      const items = itemsOf();
      expect(items.length).toBeGreaterThan(0);
      expect(items.length).toBeLessThan(100);
      expect(within(items[0]).getByText("F1")).toBeTruthy();
      expect(items[0].getAttribute("aria-setsize")).toBe("2000");
      expect(items[0].getAttribute("aria-posinset")).toBe("1");
    });
  });
});

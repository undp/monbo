import { useState } from "react";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { I18nextProvider } from "react-i18next";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { SortBy } from "@/components/reusable/Table";
import { createTestI18n } from "@/test/i18n";
import { stubViewportWidth } from "@/test/viewport";
import type { ColumnFilters } from "@/utils/dataTable";
import { FlowDataTable, type FlowColumn } from "./FlowDataTable";
import { APP_HEADER_HEIGHT } from "./flowLayoutSizes";
import { RESULTS_TABLE_FRAME } from "./flowTable";

interface Row {
  id: string;
  producer: string;
  crop: string;
  n: number;
}

const ROWS: Row[] = [
  { id: "1", producer: "Ana Gómez", crop: "Café", n: 5 },
  { id: "2", producer: "Luis", crop: "Cacao", n: 3 },
  { id: "3", producer: "Ana Gómez", crop: "Cacao", n: 9 },
  { id: "4", producer: "Marta", crop: "Café", n: 1 },
  { id: "5", producer: "Luis", crop: "Maíz", n: 7 },
];

const COLUMNS: FlowColumn<Row>[] = [
  { attr: "id", header: "ID", headerText: "ID", render: (row) => row.id },
  {
    attr: "producer",
    header: "Productor",
    headerText: "Productor",
    render: (row) => row.producer,
    sortValue: (row) => row.producer,
    filter: { value: (row) => row.producer },
  },
  {
    attr: "crop",
    header: "Cultivo",
    headerText: "Cultivo",
    render: (row) => row.crop,
    filter: { value: (row) => row.crop },
  },
  {
    attr: "n",
    header: "N",
    headerText: "N",
    render: (row) => row.n,
    sortValue: (row) => row.n,
    filter: { value: (row) => String(row.n) },
  },
];

interface HarnessProps {
  rows?: Row[];
  footer?: Record<string, React.ReactNode>;
  onRowClick?: (row: Row) => void;
  renderCard?: (row: Row) => React.ReactNode;
  cardSummary?: React.ReactNode;
}

const Harness = ({
  rows = ROWS,
  footer,
  onRowClick,
  renderCard,
  cardSummary,
}: HarnessProps) => {
  const [sort, setSort] = useState<SortBy | null>(null);
  const [filters, setFilters] = useState<ColumnFilters>({});
  return (
    <FlowDataTable
      rows={rows}
      rowKey={(row) => row.id}
      columns={COLUMNS}
      footer={footer}
      sort={sort}
      onSortChange={setSort}
      filters={filters}
      onFiltersChange={setFilters}
      onRowClick={onRowClick}
      renderCard={renderCard}
      cardSummary={cardSummary}
      empty="Nada"
      aria-label="Filas"
    />
  );
};

const renderTable = async (props: HarnessProps = {}) => {
  const i18n = await createTestI18n("es");
  return render(
    <I18nextProvider i18n={i18n}>
      <Harness {...props} />
    </I18nextProvider>
  );
};

const bodyRows = () => within(screen.getByRole("table")).getAllByRole("row").slice(1);
const column = (index: number) =>
  bodyRows().map((row) => within(row).getAllByRole("cell")[index].textContent);
const openMenu = (name: string) =>
  fireEvent.click(screen.getByRole("button", { name }));
const tick = (name: string) => fireEvent.click(screen.getByRole("checkbox", { name }));
const press = (name: string) => fireEvent.click(screen.getByRole("button", { name }));
const menuClosed = () =>
  waitFor(() => expect(screen.queryByText("(Seleccionar todo)")).toBeNull());

const manyRows = (length: number): Row[] =>
  Array.from({ length }, (_, index) => ({
    id: String(index),
    producer: `P${index}`,
    crop: "Café",
    n: index,
  }));

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  Object.defineProperty(window, "scrollY", { value: 0, configurable: true });
});

describe("FlowDataTable layout", () => {
  it("renders only the rows in view from 100 rows on", async () => {
    // jsdom lays nothing out: the window is 768 px tall, and rows are one line each
    vi.spyOn(HTMLElement.prototype, "offsetHeight", "get").mockReturnValue(57);
    await renderTable({ rows: manyRows(1000) });

    const rendered = bodyRows().filter((row) => row.getAttribute("aria-hidden") === null);
    expect(rendered.length).toBeGreaterThan(0);
    expect(rendered.length).toBeLessThan(100);
    expect(screen.getByRole("table").getAttribute("aria-rowcount")).toBe("1001");
  });

  it("follows the page's scroll", async () => {
    vi.spyOn(HTMLElement.prototype, "offsetHeight", "get").mockReturnValue(57);
    await renderTable({ rows: manyRows(1000) });

    act(() => {
      Object.defineProperty(window, "scrollY", { value: 28500, configurable: true });
      fireEvent.scroll(window);
    });

    expect(screen.getByText("P500")).toBeTruthy();
    expect(screen.queryByText("P0")).toBeNull();
  });

  it("renders every row of a short list", async () => {
    await renderTable({
      rows: Array.from({ length: 12 }, (_, index) => ({ ...ROWS[0], id: String(index) })),
    });

    expect(bodyRows()).toHaveLength(12);
    expect(screen.getByRole("table").getAttribute("aria-rowcount")).toBeNull();
  });

  it("lets the page scroll it under the app header", async () => {
    await renderTable();

    const frame = screen.getByTestId("results-frame");
    const head = frame.querySelector("thead")!;
    expect(getComputedStyle(frame).overflowY).toBe("visible");
    expect(RESULTS_TABLE_FRAME.overflowX).toEqual({ xs: "auto", md: "clip" });
    expect(getComputedStyle(head).position).toBe("sticky");
  });

  it("offsets the sticky header and footer only from md up", async () => {
    await renderTable({ footer: { id: "Total" } });

    const table = screen.getByRole("table");
    const head = table.querySelector("thead")!;
    const foot = table.querySelector("tfoot")!;
    // jsdom has no layout and skips media rules: read the rules the page injected
    const rulesOf = (el: Element) => {
      const cls = [...el.classList].find((name) => name.startsWith("css-"))!;
      return [...document.querySelectorAll("style")]
        .map((style) => style.textContent ?? "")
        .join("")
        .split("}")
        .filter((rule) => rule.includes(`.${cls}`))
        .join("}");
    };
    const sticky = (rules: string, side: string, md: string) =>
      expect(rules).toMatch(
        new RegExp(
          `min-width:0px\\)\\{[^}]*\\{${side}:0;\\}@media \\(min-width:900px\\)\\{[^}]*\\{${side}:${md}`
        )
      );

    sticky(rulesOf(head), "top", `${APP_HEADER_HEIGHT}px`);
    sticky(rulesOf(foot), "bottom", "var\\(--monbo-step-footer-height, 0px\\)");
  });

  it("has a sticky footer only when given one", async () => {
    const { unmount } = await renderTable({ footer: { id: "Total" } });
    const foot = screen.getByRole("table").querySelector("tfoot")!;
    expect(getComputedStyle(foot).position).toBe("sticky");
    expect(within(foot).getByText("Total")).toBeTruthy();
    unmount();

    await renderTable();
    expect(screen.getByRole("table").querySelector("tfoot")).toBeNull();
  });

  it("paints the sticky footer white so rows don't read through it", async () => {
    await renderTable({ footer: { id: "Total" } });

    const foot = screen.getByRole("table").querySelector("tfoot")!;
    const cell = within(foot).getByText("Total").closest("td")!;
    expect(getComputedStyle(cell).backgroundColor).toBe("rgb(255, 255, 255)");
    const cls = [...screen.getByTestId("results-frame").classList].find((name) =>
      name.startsWith("css-")
    )!;
    const rules = [...document.querySelectorAll("style")]
      .map((style) => style.textContent ?? "")
      .join("");
    expect(rules).toMatch(
      new RegExp(`\\.${cls} tfoot td\\{[^}]*box-shadow:inset 0 1px 0 #e2ecf5`)
    );
  });

  it("keeps the header and its filters over the empty state", async () => {
    await renderTable({ rows: [] });

    expect(screen.getAllByRole("columnheader")).toHaveLength(4);
    expect(screen.getByRole("button", { name: "Filtrar Productor" })).toBeTruthy();
    const empty = screen.getByText("Nada");
    expect(empty.closest("td")!.getAttribute("colspan")).toBe("4");
  });

  it("calls onRowClick with the clicked row", async () => {
    const onRowClick = vi.fn();
    await renderTable({ onRowClick });

    fireEvent.click(screen.getByText("Marta"));
    expect(onRowClick).toHaveBeenCalledWith(ROWS[3]);
  });

  it("sorts from the header: asc, desc, then the input order", async () => {
    await renderTable();

    press("Productor");
    expect(column(1)).toEqual(["Ana Gómez", "Ana Gómez", "Luis", "Luis", "Marta"]);
    press("Productor");
    expect(column(1)).toEqual(["Marta", "Luis", "Luis", "Ana Gómez", "Ana Gómez"]);
    press("Productor");
    expect(column(1)).toEqual(ROWS.map((row) => row.producer));
  });
});

describe("FlowDataTable click targets", () => {
  it("gives the sort and filter targets 24 px", async () => {
    await renderTable();

    expect(getComputedStyle(screen.getByRole("button", { name: "Productor" })).minHeight).toBe(
      "24px"
    );
    const funnel = getComputedStyle(screen.getByRole("button", { name: "Filtrar Productor" }));
    expect(funnel.minWidth).toBe("24px");
    expect(funnel.minHeight).toBe("24px");
  });
});

describe("ColumnFilterMenu", () => {
  it("lists each value with its count and hides the unticked ones", async () => {
    await renderTable();

    openMenu("Filtrar Productor");
    expect(screen.getByText("(Seleccionar todo)")).toBeTruthy();
    ["Ana Gómez (2)", "Luis (2)", "Marta (1)"].forEach((name) =>
      expect(screen.getByRole("checkbox", { name })).toBeTruthy()
    );
    tick("Ana Gómez (2)");
    press("Aplicar");
    await menuClosed();

    expect(column(0)).toEqual(["2", "4", "5"]);
    expect(screen.getByRole("button", { name: "Filtrar Productor (filtro aplicado)" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Filtrar Cultivo" })).toBeTruthy();
  });

  it("announces a dialog popup that only filters", async () => {
    await renderTable();

    expect(
      screen.getByRole("button", { name: "Filtrar Productor" }).getAttribute("aria-haspopup")
    ).toBe("dialog");
    openMenu("Filtrar Productor");
    expect(screen.queryByRole("menu")).toBeNull();
    expect(screen.queryByText(/Ordenar/)).toBeNull();
  });

  it("narrows by search, and Aplicar keeps only the listed, ticked values", async () => {
    await renderTable();

    openMenu("Filtrar Productor");
    fireEvent.change(screen.getByRole("textbox", { name: "Buscar" }), {
      target: { value: "LU" },
    });
    expect(screen.queryByRole("checkbox", { name: "Marta (1)" })).toBeNull();
    press("Aplicar");
    await menuClosed();

    expect(column(0)).toEqual(["2", "5"]);
  });

  it("matches the search without accents", async () => {
    await renderTable();

    openMenu("Filtrar Productor");
    fireEvent.change(screen.getByRole("textbox", { name: "Buscar" }), {
      target: { value: "gomez" },
    });
    expect(screen.getByRole("checkbox", { name: "Ana Gómez (2)" })).toBeTruthy();
    expect(screen.queryByRole("checkbox", { name: "Luis (2)" })).toBeNull();
  });

  it("turns Aplicar off while nothing is ticked", async () => {
    await renderTable();

    openMenu("Filtrar Productor");
    const apply = screen.getByRole("button", { name: "Aplicar" }) as HTMLButtonElement;
    expect(apply.disabled).toBe(false);
    tick("(Seleccionar todo)");
    expect(apply.disabled).toBe(true);
  });

  it("cascades: a menu lists the rows the other columns leave, its own hidden value too", async () => {
    await renderTable();

    openMenu("Filtrar Cultivo");
    tick("Café (2)");
    tick("Cacao (2)");
    press("Aplicar");
    await menuClosed();

    openMenu("Filtrar Productor");
    expect(screen.getByRole("checkbox", { name: "Luis (1)" })).toBeTruthy();
    expect(screen.queryByRole("checkbox", { name: /Ana Gómez/ })).toBeNull();
    fireEvent.keyDown(screen.getByRole("textbox", { name: "Buscar" }), { key: "Escape" });
    await menuClosed();

    openMenu("Filtrar Cultivo (filtro aplicado)");
    expect((screen.getByRole("checkbox", { name: "Café (2)" }) as HTMLInputElement).checked).toBe(false);
    expect((screen.getByRole("checkbox", { name: "Maíz (1)" }) as HTMLInputElement).checked).toBe(true);
  });

  it("lists at most 200 values and says how many there are", async () => {
    const many = Array.from({ length: 250 }, (_, index) => ({
      id: String(index),
      producer: `P${String(index).padStart(3, "0")}`,
      crop: "Café",
      n: index,
    }));
    await renderTable({ rows: many });

    openMenu("Filtrar Productor");
    // 200 values and "(Seleccionar todo)"
    expect(screen.getAllByRole("checkbox")).toHaveLength(201);
    expect(screen.getByText("Se muestran 200 de 250: busca para encontrar el resto.")).toBeTruthy();
  });

  it("brings the rows back with Limpiar", async () => {
    await renderTable();

    openMenu("Filtrar Productor");
    tick("Luis (2)");
    tick("Marta (1)");
    press("Aplicar");
    await menuClosed();
    expect(column(0)).toEqual(["1", "3"]);

    openMenu("Filtrar Productor (filtro aplicado)");
    press("Limpiar");
    await menuClosed();
    expect(column(0)).toEqual(["1", "2", "3", "4", "5"]);
  });
});

describe("FlowDataTable cards", () => {
  const card = (row: Row) => <span>{`${row.producer} · ${row.crop}`}</span>;
  const cardItems = () => within(screen.getByRole("list", { name: "Filas" })).getAllByRole("listitem");

  it("lists the rows as cards on a phone, in the table's order", async () => {
    stubViewportWidth(375);
    await renderTable({ renderCard: card });

    expect(screen.queryByRole("table")).toBeNull();
    expect(cardItems().map((item) => item.textContent)).toEqual([
      "Ana Gómez · Café",
      "Luis · Cacao",
      "Ana Gómez · Cacao",
      "Marta · Café",
      "Luis · Maíz",
    ]);
  });

  it("marks the card list with an explicit list role", async () => {
    stubViewportWidth(375);
    await renderTable({ renderCard: card });

    expect(screen.getByRole("list", { name: "Filas" }).getAttribute("role")).toBe("list");
  });

  it("keeps the table from 600 px up", async () => {
    stubViewportWidth(1440);
    await renderTable({ renderCard: card });

    expect(screen.getByRole("table")).toBeTruthy();
    expect(screen.queryByRole("list")).toBeNull();
  });

  it("keeps the table on a phone without a card renderer", async () => {
    stubViewportWidth(375);
    await renderTable();

    expect(screen.getByRole("table")).toBeTruthy();
    expect(screen.queryByRole("list")).toBeNull();
  });

  it("renders only the cards in view from 100 rows on", async () => {
    stubViewportWidth(375);
    vi.spyOn(HTMLElement.prototype, "offsetHeight", "get").mockReturnValue(140);
    await renderTable({ rows: manyRows(500), renderCard: card });

    expect(cardItems().length).toBeGreaterThan(0);
    expect(cardItems().length).toBeLessThan(100);
  });

  it("shows the summary above the first card", async () => {
    stubViewportWidth(375);
    await renderTable({ renderCard: card, cardSummary: <p>Resumen</p> });

    const summary = screen.getByText("Resumen");
    expect(
      summary.compareDocumentPosition(cardItems()[0]) & Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy();
  });

  it("shows the empty message when no row passes the filters", async () => {
    stubViewportWidth(375);
    await renderTable({ rows: [], renderCard: card });

    expect(screen.getByText("Nada")).toBeTruthy();
    expect(screen.queryByRole("list")).toBeNull();
  });
});

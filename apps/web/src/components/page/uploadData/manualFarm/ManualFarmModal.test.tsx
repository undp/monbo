import { useEffect } from "react";
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { I18nextProvider } from "react-i18next";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DataContext } from "@/context/DataContext";
import type { UploadField } from "@/interfaces/UploadField";
import { makeCustomField } from "@/test/factories";
import { createTestI18n } from "@/test/i18n";
import { makeDataContext } from "@/test/renderWithData";
import { stubViewportWidth } from "@/test/viewport";
import { defaultUploadFields } from "@/test/uploadFields";
import { FarmRow } from "@/interfaces/FarmRow";
import { getCountryBounds } from "@/utils/countryBounds";
import { drawingBounds, farmRowToDrawing, unionBounds } from "@/utils/drawing";
import type { DrawingMapProps } from "./DrawingMap";
import { ManualFarmModal } from "./ManualFarmModal";
import { parseTextNumber } from "@/utils/fieldValues";
import { validateManualFarm, emptyValues } from "./ManualFarmModalForm";

// jsdom has no Google Maps: the map is replaced by a stub that records its props,
// and the tests play the map's events through them.
vi.setConfig({ testTimeout: 15_000 });

let mapProps: DrawingMapProps | null = null;
let mapMounts = 0;
vi.mock("./DrawingMap", () => ({
  DrawingMap: (props: DrawingMapProps) => {
    mapProps = props;
    useEffect(() => {
      mapMounts += 1;
    }, []);
    return <div data-testid="drawing-map" role="img" aria-label="Mapa de dibujo" />;
  },
}));

const map = () => {
  if (!mapProps) throw new Error("The map isn't mounted");
  return mapProps;
};

const p = (lng: number, lat: number) => ({ lat, lng });
const square = [p(-70, -33), p(-69.99, -33), p(-69.99, -32.99), p(-70, -32.99)];
const squareCoordinates =
  "[[[-70,-33],[-69.99,-33],[-69.99,-32.99],[-70,-32.99],[-70,-33]]]";

const renderModal = async (
  props: Partial<React.ComponentProps<typeof ManualFarmModal>> = {},
  uploadFields: UploadField[] | null = null,
  { waitForMap = true } = {}
) => {
  mapProps = null;
  mapMounts = 0;
  const i18n = await createTestI18n("es");
  const onSave = vi.fn();
  const onCancel = vi.fn();
  render(
    <I18nextProvider i18n={i18n}>
      <DataContext.Provider value={makeDataContext({ uploadFields })}>
        <ManualFarmModal
          open
          country="CL"
          onCancel={onCancel}
          onSave={onSave}
          {...props}
        />
      </DataContext.Provider>
    </I18nextProvider>
  );
  if (waitForMap) {
    // The map mounts once the Dialog has opened
    // (the 1 s default of findBy* is not enough when the full suite saturates the CPU)
    await screen.findByTestId("drawing-map", {}, { timeout: 10_000 });
  } else {
    // A farm that opens on the data step mounts no map: let the Dialog finish
    // entering, which is when a visible column would have mounted it
    await screen.findByRole("dialog");
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 400));
    });
  }
  return { onSave, onCancel };
};

// An open suggestions list is labelled by the same text as its input
const field = (label: RegExp) => {
  const input = screen
    .getAllByLabelText(label)
    .find((element) => element.tagName === "INPUT");
  if (!input) throw new Error(`No input labelled ${label}`);
  return input as HTMLInputElement;
};

const type = (label: RegExp, value: string) =>
  fireEvent.change(field(label), { target: { value } });

// The unit is a select: its list opens on mouse down
const pickUnit = (option: string) => {
  fireEvent.mouseDown(
    screen.getByRole("combobox", { name: /^Unidad cantidad producción/ })
  );
  fireEvent.click(screen.getByRole("option", { name: option }));
};

const fillMandatoryFields = () => {
  type(/^Nombre productor/, "Juana Pérez");
  type(/^Fecha producción \(inicio\)/, "2024-05-01");
  type(/^Cantidad producción/, "1.200,5");
  pickUnit("kg (kilogramos)");
  type(/^Tipo de cultivo/, "Café");
};

// The farm's first part, closed; and one still being drawn
const closed = (...exteriors: (typeof square)[]) => ({
  type: "polygon",
  parts: exteriors.map((exterior) => ({ exterior, holes: [] })),
  open: null,
});
const opened = (vertices: typeof square) => ({
  type: "polygon",
  parts: [],
  open: { vertices },
});
const EXTERIOR = { part: 0, hole: null };

// Clicks the ring's vertices, then the first one, which closes it
const drawRing = (ring: typeof square) => {
  ring.forEach((vertex) => act(() => map().onMapClick(vertex)));
  act(() => map().onVertexClick({ ring: "open", index: 0 }));
};
const drawSquare = () => drawRing(square);

const rect = (west: number, south: number, east: number, north: number) => [
  p(west, south),
  p(east, south),
  p(east, north),
  p(west, north),
];
// The hole of a listed farm, and a part beside the square
const HOLE = rect(-69.997, -32.997, -69.993, -32.993);
const BESIDE = rect(-69.98, -33, -69.97, -32.99);

const press = (name: string) =>
  fireEvent.click(screen.getByRole("button", { name }));

// The dialog has two status regions: the footer's, and the location notice's
const statuses = () => screen.getAllByRole("status");
const footerStatus = () =>
  statuses().find((element) => element.closest(".MuiDialogActions-root"))!;
const locationStatus = () =>
  statuses().find((element) => !element.closest(".MuiDialogActions-root"))!;

const addButton = () => screen.getByRole("button", { name: "Agregar" });

// Measured in `pnpm test` on a loaded host (load average 22): these tests took 0.5-2.0 s
// alone and up to 7.7 s, past the 5 s default. 3x the slowest run, for the whole file.
// Vitest isolates each file, so this does not leak into other files.
vi.setConfig({ testTimeout: 23_000 });

describe("ManualFarmModal", () => {
  it("opens the map on the selected country", async () => {
    await renderModal();
    expect(map().initialBounds).toEqual(getCountryBounds("CL"));
  });

  describe("with the farms already listed", () => {
    const listed = (id: string, west: number): FarmRow => ({
      id,
      producerName: "Ana",
      cropType: "Cacao",
      productionQuantity: 1,
      productionQuantityUnit: "kg",
      coordinatesFormat: "GeoJSON",
      geometryType: "Polygon",
      farmCoordinates: JSON.stringify([
        [
          [west, -33],
          [west + 0.01, -33],
          [west + 0.01, -32.99],
          [west, -32.99],
          [west, -33],
        ],
      ]),
      documents: [],
    });
    const first = listed("F1", -70);
    const second = listed("F2", -60);
    const wkt: FarmRow = {
      ...listed("F3", 0),
      coordinatesFormat: "WKT",
      farmCoordinates: "POINT (0 0)",
    };
    const boundsOf = (farm: FarmRow) => {
      const result = farmRowToDrawing(farm);
      if (!result.editable) throw new Error("Not editable");
      return drawingBounds(result.drawing, 0);
    };

    it("opens on the listed farms and draws them as references", async () => {
      await renderModal({ referenceRows: [first, second, wkt] });

      expect(map().initialBounds).toEqual(
        unionBounds([boundsOf(first), boundsOf(second)])
      );
      expect(map().references).toHaveLength(2);
    });

    it("opens on the farm being edited, not on the listed ones", async () => {
      await renderModal({ initialRow: first, referenceRows: [first, second] });

      expect(map().initialBounds).toEqual(boundsOf(first));
    });

    it("opens on the country when no listed farm can be drawn", async () => {
      await renderModal({ referenceRows: [wkt] });

      expect(map().initialBounds).toEqual(getCountryBounds("CL"));
      expect(map().references).toHaveLength(0);
    });
  });

  it("is named by its title alone, and described by its subtitle", async () => {
    await renderModal();
    // The subtitle and the close button sit outside the DialogTitle, which names it
    const dialog = screen.getByRole("dialog", { name: "Agregar parcela manualmente" });
    expect(dialog.getAttribute("aria-describedby")).toBeTruthy();
    expect(
      document.getElementById(dialog.getAttribute("aria-describedby")!)?.textContent
    ).toBe("Dibuja la parcela en el mapa satelital y completa sus datos de producción.");
  });

  it("names the \"How to draw\" dialog by its title alone", async () => {
    await renderModal();
    fireEvent.click(screen.getByRole("button", { name: "¿Cómo dibujar?" }));
    expect(screen.getByRole("dialog", { name: "Cómo dibujar la parcela" })).toBeTruthy();
  });

  it("adds a drawn polygon as a GeoJSON row", async () => {
    const { onSave } = await renderModal();
    expect(addButton()).toHaveProperty("disabled", true);

    drawSquare();
    expect(map().drawing).toEqual(closed(square));
    expect(addButton()).toHaveProperty("disabled", false);

    fillMandatoryFields();
    type(/^ID/, " F-1 ");
    fireEvent.click(addButton());

    expect(onSave).toHaveBeenCalledOnce();
    expect(onSave.mock.calls[0][0]).toEqual({
      id: "F-1",
      producerName: "Juana Pérez",
      productionDate: "2024-05-01",
      productionDateEnd: null,
      productionQuantity: 1200.5,
      productionQuantityUnit: "kg",
      region: null,
      association: null,
      cropType: "Café",
      coordinatesFormat: "GeoJSON",
      geometryType: "Polygon",
      farmCoordinates: squareCoordinates,
      area: null,
      documents: [],
    } satisfies FarmRow);
  });

  it("adds a farm with a production range as two days", async () => {
    const { onSave } = await renderModal();
    drawSquare();
    fillMandatoryFields();
    type(/^Fecha producción \(fin/, "2024-10-31");
    fireEvent.click(addButton());

    expect(onSave).toHaveBeenCalledOnce();
    expect(onSave.mock.calls[0][0]).toMatchObject({
      productionDate: "2024-05-01",
      productionDateEnd: "2024-10-31",
    });
  });

  it("marks an end before the start and does not add the farm", async () => {
    const { onSave } = await renderModal();
    drawSquare();
    fillMandatoryFields();
    type(/^Fecha producción \(fin/, "2024-04-30");
    fireEvent.click(addButton());

    expect(onSave).not.toHaveBeenCalled();
    expect(
      field(/^Fecha producción \(fin/).getAttribute("aria-invalid")
    ).toBe("true");
    expect(
      screen.getByText("No puede ser anterior a la fecha de inicio")
    ).toBeTruthy();
  });

  it("rejects a vertex that makes the edges cross", async () => {
    await renderModal();
    square.slice(0, 3).forEach((vertex) => act(() => map().onMapClick(vertex)));
    // From the third vertex back below the first edge
    act(() => map().onMapClick(p(-69.995, -33.01)));

    expect(
      screen.getByText(/haría que los bordes del polígono se crucen/)
    ).toBeTruthy();
    // The warning's close button is named in Spanish, not MUI's default "Close"
    const warning = screen.getByRole("alert");
    expect(within(warning).getByRole("button", { name: "Cerrar" })).toBeTruthy();
    expect(map().drawing).toEqual(opened(square.slice(0, 3)));
  });

  it("undoes a dragged vertex that would cross, and keeps one that doesn't", async () => {
    await renderModal();
    drawSquare();

    let accepted = true;
    act(() => {
      accepted = map().onPathEdit({
        ring: EXTERIOR,
        kind: "move",
        index: 2,
        position: p(-69.995, -33.01),
      });
    });
    expect(accepted).toBe(false);
    expect(map().drawing).toEqual(closed(square));

    act(() => {
      accepted = map().onPathEdit({
        ring: EXTERIOR,
        kind: "move",
        index: 2,
        position: p(-69.98, -32.98),
      });
    });
    expect(accepted).toBe(true);
    expect(map().drawing).toEqual(
      closed([square[0], square[1], p(-69.98, -32.98), square[3]])
    );
  });

  it("deletes a vertex on right-click, keeping at least 3", async () => {
    await renderModal();
    drawSquare();

    act(() => map().onVertexRightClick({ ring: EXTERIOR, index: 1 }));
    expect(map().drawing).toEqual(closed([square[0], square[2], square[3]]));

    act(() => map().onVertexRightClick({ ring: EXTERIOR, index: 0 }));
    expect(screen.getByText(/necesita al menos 3 vértices/)).toBeTruthy();
    expect(map().drawing).toEqual(closed([square[0], square[2], square[3]]));
  });

  it("lists the vertices' coordinates as they are drawn", async () => {
    await renderModal();
    const list = () =>
      within(screen.getByRole("region", { name: /^Vértices de la parcela/ }));

    act(() => map().onMapClick(square[0]));
    act(() => map().onMapClick(square[1]));
    expect(
      screen.getByRole("heading", { name: "Vértices de la parcela (2)" })
    ).toBeTruthy();
    const rows = list().getAllByRole("row").slice(1);
    expect(rows.map((row) => row.textContent)).toEqual([
      "Parte 1",
      "1-33.000000-70.000000",
      "2-33.000000-69.990000",
    ]);

    act(() => map().onMapClick(square[2]));
    act(() => map().onMapClick(square[3]));
    act(() => map().onVertexClick({ ring: "open", index: 0 }));
    act(() =>
      map().onPathEdit({
        ring: EXTERIOR,
        kind: "move",
        index: 2,
        position: p(-69.98, -32.98),
      })
    );
    // The header, "Parte 1", then the vertices
    expect(list().getAllByRole("row")[4].textContent).toBe(
      "3-32.980000-69.980000"
    );
  });

  it("selects a closed polygon's vertex from its row", async () => {
    await renderModal();
    drawSquare();
    const rows = within(
      screen.getByRole("region", { name: /^Vértices de la parcela/ })
    ).getAllByRole("row");

    // The header, "Parte 1", then its second vertex
    fireEvent.click(rows[3]);
    expect(map().selectedVertex).toEqual({ ring: EXTERIOR, index: 1 });
    fireEvent.click(screen.getByRole("button", { name: "Borrar vértice" }));
    expect(map().drawing).toEqual(closed([square[0], square[2], square[3]]));
  });

  it("shows a point's coordinates", async () => {
    await renderModal();
    fireEvent.click(screen.getByRole("button", { name: "Punto" }));
    act(() => map().onMapClick(p(-84.0023, 9.8783)));

    const rows = within(
      screen.getByRole("region", { name: "Centro del punto" })
    ).getAllByRole("row");
    expect(rows.slice(1).map((row) => row.textContent)).toEqual([
      "9.878300-84.002300",
    ]);
  });

  it("draws a point as the 4 ha circle until it has an area", async () => {
    await renderModal();
    fireEvent.click(screen.getByRole("button", { name: "Punto" }));
    act(() => map().onMapClick(p(-84.0023, 9.8783)));

    // r = sqrt(40,000 m² / π)
    expect(map().radius).toBe(112.84);
  });

  it("adds a point with its area, and draws the circle of that area", async () => {
    const { onSave } = await renderModal();
    fireEvent.click(screen.getByRole("button", { name: "Punto" }));
    act(() => map().onMapClick(p(-84.0023, 9.8783)));

    fillMandatoryFields();
    type(/^Superficie \[hectáreas\]/, "2,5");
    // r = sqrt(25,000 m² / π)
    expect(map().radius).toBe(89.21);
    fireEvent.click(addButton());

    expect(onSave.mock.calls[0][0]).toMatchObject({
      coordinatesFormat: "GeoJSON",
      geometryType: "Point",
      farmCoordinates: "[-84.0023,9.8783]",
      area: 2.5,
    });
  });

  it("marks the missing and invalid fields, and doesn't add the farm", async () => {
    const { onSave } = await renderModal();
    drawSquare();
    fillMandatoryFields();
    type(/^Tipo de cultivo/, "  ");
    type(/^Cantidad producción/, "1.2.3");
    fireEvent.click(screen.getByRole("button", { name: "Agregar documento" }));
    type(/^Enlace documento 1/, "drive/file.pdf");
    fireEvent.click(addButton());

    expect(onSave).not.toHaveBeenCalled();
    expect(field(/^Tipo de cultivo/).getAttribute("aria-invalid")).toBe("true");
    expect(screen.getByText("Dato obligatorio")).toBeTruthy();
    expect(
      screen.getByText("Escribe los decimales con coma, por ejemplo 1200,5")
    ).toBeTruthy();
    expect(screen.getByText(/empiece con http:\/\/ o https:\/\//)).toBeTruthy();

    // Fixing a field clears its mark
    type(/^Tipo de cultivo/, "Café");
    expect(field(/^Tipo de cultivo/).getAttribute("aria-invalid")).toBe(
      "false"
    );
  });

  it("needs a point's area", async () => {
    const { onSave } = await renderModal();
    fireEvent.click(screen.getByRole("button", { name: "Punto" }));
    act(() => map().onMapClick(p(-84, 9.8)));
    fillMandatoryFields();
    fireEvent.click(addButton());

    expect(onSave).not.toHaveBeenCalled();
    expect(field(/^Superficie/).getAttribute("aria-invalid")).toBe("true");
  });

  it("loads a listed farm, and saves its new geometry with its data", async () => {
    const initialRow: FarmRow = {
      id: "F-1",
      producerName: "Juana Pérez",
      productionDate: "2024-05-01",
      productionDateEnd: "2024-10-31",
      productionQuantity: 1200.5,
      productionQuantityUnit: "kg",
      region: "Maule",
      association: null,
      cropType: "Café",
      coordinatesFormat: "GeoJSON",
      geometryType: "Polygon",
      farmCoordinates: squareCoordinates,
      area: null,
      documents: [{ name: "Título", url: "https://example.org/t.pdf" }],
    };
    const { onSave } = await renderModal({ initialRow });

    expect(screen.getByText("Editar parcela")).toBeTruthy();
    expect(field(/^Nombre productor/).value).toBe("Juana Pérez");
    expect(field(/^Fecha producción \(inicio\)/).value).toBe("2024-05-01");
    expect(field(/^Fecha producción \(fin/).value).toBe("2024-10-31");
    expect(field(/^Cantidad producción/).value).toBe("1200,5");
    expect(field(/^Enlace documento 1/).value).toBe(
      "https://example.org/t.pdf"
    );
    expect(map().drawing).toEqual(closed(square));
    // The map opens on the farm, not on the country
    expect(map().initialBounds).toMatchObject({ west: -70, east: -69.99 });

    act(() => {
      map().onPathEdit({
        ring: EXTERIOR,
        kind: "move",
        index: 2,
        position: p(-69.98, -32.98),
      });
    });
    fireEvent.click(screen.getByRole("button", { name: "Guardar" }));

    expect(onSave).toHaveBeenCalledOnce();
    expect(onSave.mock.calls[0][0]).toEqual({
      ...initialRow,
      farmCoordinates:
        "[[[-70,-33],[-69.99,-33],[-69.98,-32.98],[-70,-32.99],[-70,-33]]]",
    });
  });

  it("keeps a listed farm's data when its geometry can't be edited", async () => {
    await renderModal({
      initialRow: {
        producerName: "Juana Pérez",
        coordinatesFormat: "WKT",
        geometryType: "Polygon",
        farmCoordinates: "POLYGON((0 0, 1 0, 1 1, 0 0))",
        documents: [],
      },
    });
    expect(screen.getByText(/no tiene coordenadas GeoJSON/)).toBeTruthy();
    expect(field(/^Nombre productor/).value).toBe("Juana Pérez");
    expect(map().drawing).toBeNull();
    expect(screen.getByRole("button", { name: "Guardar" })).toHaveProperty(
      "disabled",
      true
    );
  });

  it("opens a larger animation of how to draw from its button", async () => {
    await renderModal();
    const animation = () => screen.queryByAltText(/^Animación: se hace clic/);
    expect(animation()).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "¿Cómo dibujar?" }));
    expect(animation()?.getAttribute("src")).toBe(
      "/images/manual-farm-drawing-es.gif"
    );
    expect(screen.getByText(/Presiona «Cerrar polígono»/)).toBeTruthy();
  });

  it("lists five steps in the \"How to draw\" dialog and never mentions holes", async () => {
    await renderModal();
    fireEvent.click(screen.getByRole("button", { name: "¿Cómo dibujar?" }));
    const dialog = screen.getByRole("dialog", { name: "Cómo dibujar la parcela" });
    expect(within(dialog).getAllByRole("listitem")).toHaveLength(5);
    expect(within(dialog).queryByText(/hueco/i)).toBeNull();
    expect(within(dialog).queryByAltText(/hueco/i)).toBeNull();
  });

  it("adds vertices at typed coordinates", async () => {
    const { onSave } = await renderModal();
    const addPoint = () =>
      fireEvent.click(screen.getByRole("button", { name: "Agregar punto" }));
    const typePosition = ({ lat, lng }: { lat: number; lng: number }) => {
      type(/^Latitud/, String(lat).replace(".", ","));
      type(/^Longitud/, String(lng));
    };

    typePosition(square[0]);
    addPoint();
    // The first one zooms in on it, and the fields empty for the next one
    expect(map().focus).toMatchObject({ center: square[0], keepZoom: false });
    expect(field(/^Latitud/).value).toBe("");

    square.slice(1).forEach((vertex) => {
      typePosition(vertex);
      addPoint();
    });
    expect(map().focus).toMatchObject({ center: square[3], keepZoom: true });
    expect(map().drawing).toEqual(opened(square));

    // One that crosses an edge is rejected, and stays typed to fix it
    typePosition(p(-69.995, -33.01));
    addPoint();
    expect(screen.getByText(/bordes del polígono se crucen/)).toBeTruthy();
    expect(field(/^Longitud/).value).toBe("-69.995");
    expect(map().drawing).toEqual(opened(square));

    fireEvent.click(screen.getByRole("button", { name: "Cerrar polígono" }));
    expect(
      screen.getByRole("button", { name: "Agregar punto" })
    ).toHaveProperty("disabled", true);
    fillMandatoryFields();
    fireEvent.click(addButton());
    expect(onSave.mock.calls[0][0]).toMatchObject({
      farmCoordinates: squareCoordinates,
    });
  });

  it("places a point at typed coordinates", async () => {
    await renderModal();
    fireEvent.click(screen.getByRole("button", { name: "Punto" }));
    type(/^Latitud/, "9,8783");
    type(/^Longitud/, "-84.0023");
    fireEvent.click(screen.getByRole("button", { name: "Agregar punto" }));
    expect(map().drawing).toEqual({
      type: "point",
      center: p(-84.0023, 9.8783),
    });

    type(/^Latitud/, "95");
    type(/^Longitud/, "-84");
    fireEvent.click(screen.getByRole("button", { name: "Agregar punto" }));
    expect(screen.getByText(/latitud entre -90 y 90/)).toBeTruthy();
    expect(map().drawing).toMatchObject({ center: p(-84.0023, 9.8783) });
  });

  it("adds a farm of two parts as a MultiPolygon", async () => {
    const { onSave } = await renderModal();
    drawSquare();
    expect(addButton()).toHaveProperty("disabled", false);
    press("Agregar parte");
    // A ring started holds the farm back, even before its first vertex
    expect(addButton()).toHaveProperty("disabled", true);
    expect(
      screen.getByText("Cierra o descarta la parte para agregar la parcela.")
    ).toBeTruthy();
    BESIDE.forEach((vertex) => act(() => map().onMapClick(vertex)));
    expect(addButton()).toHaveProperty("disabled", true);
    act(() => map().onVertexClick({ ring: "open", index: 0 }));

    expect(map().drawing).toEqual(closed(square, BESIDE));
    fillMandatoryFields();
    fireEvent.click(addButton());
    expect(onSave.mock.calls[0][0]).toMatchObject({
      geometryType: "MultiPolygon",
      farmCoordinates:
        "[[[[-70,-33],[-69.99,-33],[-69.99,-32.99],[-70,-32.99],[-70,-33]]]," +
        "[[[-69.98,-33],[-69.97,-33],[-69.97,-32.99],[-69.98,-32.99],[-69.98,-33]]]]",
    });
  });

  it("does not offer holes once the polygon is closed", async () => {
    await renderModal();
    drawSquare();

    ["Agregar parte", "Borrar vértice", "Borrar parte"].forEach((name) =>
      expect(screen.getByRole("button", { name })).toBeTruthy()
    );
    expect(screen.queryByRole("button", { name: /hueco/i })).toBeNull();
  });

  it("explains the next part, not a hole, after \"Agregar parte\"", async () => {
    await renderModal();
    drawSquare();
    press("Agregar parte");

    expect(
      screen.getByText(
        "Dibuja la nueva parte fuera de las otras: haz clic en cada vértice y termina con «Cerrar polígono»."
      )
    ).toBeTruthy();
    expect(
      screen.getByText("Cierra o descarta la parte para agregar la parcela.")
    ).toBeTruthy();
    expect(screen.queryByText(/hueco/i)).toBeNull();
  });

  it("rejects a new part's vertex on the farm, also when typed", async () => {
    await renderModal();
    drawSquare();
    press("Agregar parte");
    type(/^Latitud/, "-32,995");
    type(/^Longitud/, "-69.995");
    press("Agregar punto");

    expect(
      screen.getByText("Una parte no puede quedar encima de otra.")
    ).toBeTruthy();
    expect(map().drawing).toMatchObject({ open: { vertices: [] } });
    // It stays typed, to fix it
    expect(field(/^Longitud/).value).toBe("-69.995");
  });

  it("lists each ring's vertices under its name", async () => {
    await renderModal();
    drawSquare();
    press("Agregar parte");
    drawRing(BESIDE);

    const headers = within(
      screen.getByRole("region", { name: "Vértices de la parcela (8)" })
    ).getAllByRole("rowheader");
    expect(headers.map((header) => header.textContent)).toEqual([
      "Parte 1",
      "Parte 2",
    ]);
  });

  it("deletes a part, but keeps the last part", async () => {
    await renderModal();
    drawSquare();
    press("Agregar parte");
    drawRing(BESIDE);

    act(() => map().onVertexClick({ ring: { part: 1, hole: null }, index: 0 }));
    press("Borrar parte");
    expect(map().drawing).toEqual(closed(square));

    act(() => map().onVertexClick({ ring: EXTERIOR, index: 0 }));
    press("Borrar parte");
    expect(screen.getByText(/necesita al menos una parte/)).toBeTruthy();
    expect(map().drawing).toEqual(closed(square));
  });

  it("discards the ring being drawn", async () => {
    await renderModal();
    drawSquare();
    press("Agregar parte");
    act(() => map().onMapClick(BESIDE[0]));
    expect(addButton()).toHaveProperty("disabled", true);

    press("Descartar parte");
    expect(map().drawing).toEqual(closed(square));
    expect(addButton()).toHaveProperty("disabled", false);
  });

  it("lists, as the user types, what is missing to add the farm", async () => {
    await renderModal();
    drawSquare();
    type(/^Nombre productor/, "Juana Pérez");
    const footer = footerStatus();
    expect(footer.textContent).toContain(
      "Faltan datos: Fecha producción (inicio), Cantidad producción, Unidad cantidad producción, Tipo de cultivo."
    );
    expect(footer.textContent).not.toContain("Nombre productor");

    type(/^Fecha producción \(inicio\)/, "2024-05-01");
    expect(footer.textContent).toContain(
      "Faltan datos: Cantidad producción, Unidad cantidad producción, Tipo de cultivo."
    );

    fillMandatoryFields();
    expect(footer.textContent).not.toContain("Faltan datos");
  });

  it("asks a point's area in the list of what is missing", async () => {
    await renderModal();
    fireEvent.click(screen.getByRole("button", { name: "Punto" }));
    act(() => map().onMapClick(p(-84, 9.8)));
    fillMandatoryFields();
    expect(footerStatus().textContent).toContain(
      "Faltan datos: Superficie [hectáreas]."
    );
  });

  it("says how many vertices \"Cerrar polígono\" needs", async () => {
    await renderModal();
    act(() => map().onMapClick(square[0]));
    act(() => map().onMapClick(square[1]));
    const finish = screen.getByRole("button", { name: "Cerrar polígono" });
    expect(finish).toHaveProperty("disabled", true);

    fireEvent.mouseOver(finish.parentElement!);
    expect((await screen.findByRole("tooltip")).textContent).toBe(
      "Un polígono necesita al menos 3 vértices (2 de 3)"
    );
  });

  it("keeps only digits and separators in the quantity", async () => {
    await renderModal();
    type(/^Cantidad producción/, "12a,5");
    expect(field(/^Cantidad producción/).value).toBe("12,5");
  });

  it("saves the unit picked from the list", async () => {
    const { onSave } = await renderModal();
    drawSquare();
    fillMandatoryFields();
    pickUnit("t (toneladas)");
    fireEvent.click(addButton());
    expect(onSave.mock.calls[0][0]).toMatchObject({ productionQuantityUnit: "t" });
  });

  it("saves a unit typed under Other", async () => {
    const { onSave } = await renderModal();
    drawSquare();
    fillMandatoryFields();
    expect(screen.queryByLabelText(/^Otra unidad/)).toBeNull();
    pickUnit("Otra");
    type(/^Otra unidad/, "sacos");
    fireEvent.click(addButton());
    expect(onSave.mock.calls[0][0]).toMatchObject({ productionQuantityUnit: "sacos" });
  });

  it("opens a listed farm with an unlisted unit under Other", async () => {
    await renderModal({
      initialRow: {
        producerName: "Juana Pérez",
        productionDate: new Date(2024, 4, 1).toISOString(),
        productionQuantity: 10,
        productionQuantityUnit: "toneladas",
        cropType: "Café",
        coordinatesFormat: "GeoJSON",
        geometryType: "Polygon",
        farmCoordinates: squareCoordinates,
        documents: [],
      },
    });
    expect(
      screen.getByRole("combobox", { name: /^Unidad cantidad producción/ })
        .textContent
    ).toBe("Otra");
    expect(field(/^Otra unidad/).value).toBe("toneladas");
  });

  it("suggests the EUDR commodities and picks one", async () => {
    const { onSave } = await renderModal();
    drawSquare();
    fillMandatoryFields();
    fireEvent.change(field(/^Tipo de cultivo/), { target: { value: "caf" } });
    fireEvent.click(await screen.findByRole("option", { name: "Café" }));
    expect(field(/^Tipo de cultivo/).value).toBe("Café");
    fireEvent.click(addButton());
    expect(onSave.mock.calls[0][0]).toMatchObject({ cropType: "Café" });
  });

  it("keeps a crop outside the suggestions", async () => {
    const { onSave } = await renderModal();
    drawSquare();
    fillMandatoryFields();
    type(/^Tipo de cultivo/, "Quinua");
    fireEvent.click(addButton());
    expect(onSave.mock.calls[0][0]).toMatchObject({ cropType: "Quinua" });
  });

  it("puts every field's label above it", async () => {
    await renderModal();
    ["Nombre productor", "Cantidad producción", "Región"].forEach((label) => {
      const text = screen.getByText(new RegExp(`^${label}`), { selector: "label" });
      expect(text.className).toContain("MuiInputLabel-shrink");
    });
  });

  it("shows the EUDR mark after the label of the marked fields", async () => {
    await renderModal();
    expect(field(/^Fecha producción \(inicio\) EUDR/)).toBeTruthy();
    expect(field(/^Nombre productor EUDR/)).toBeTruthy();
    expect(field(/^Tipo de cultivo EUDR/)).toBeTruthy();
    expect(screen.queryByLabelText(/^Región EUDR/)).toBeNull();
    expect(screen.queryByLabelText(/^ID EUDR/)).toBeNull();
    expect(
      screen.getByText(
        "EUDR: dato necesario para la debida diligencia EUDR. Puedes agregar la parcela sin él."
      )
    ).toBeTruthy();
  });

  it("an empty optional EUDR field doesn't block the farm", async () => {
    const fields = defaultUploadFields.map((item) =>
      item.id === "region" ? ({ ...item, eudr: true } as UploadField) : item
    );
    const { onSave } = await renderModal({}, fields);
    expect(field(/^Región EUDR/)).toBeTruthy();
    drawSquare();
    fillMandatoryFields();
    fireEvent.click(addButton());
    expect(onSave).toHaveBeenCalledOnce();
    expect(onSave.mock.calls[0][0]).toMatchObject({ region: null });
  });

  it("edits a listed farm with a hole and two parts", async () => {
    const { onSave } = await renderModal({
      initialRow: {
        producerName: "Juana Pérez",
        productionDate: new Date(2024, 4, 1).toISOString(),
        productionQuantity: 10,
        productionQuantityUnit: "kg",
        cropType: "Café",
        coordinatesFormat: "GeoJSON",
        geometryType: "MultiPolygon",
        farmCoordinates: JSON.stringify([
          [square, [...HOLE].reverse()].map((ring) =>
            [...ring, ring[0]].map(({ lng, lat }) => [lng, lat])
          ),
          [[...BESIDE, BESIDE[0]].map(({ lng, lat }) => [lng, lat])],
        ]),
        documents: [],
      },
    });

    expect(screen.queryByText(/no se pueden dibujar aquí/)).toBeNull();
    expect(map().drawing).toMatchObject({
      parts: [{ exterior: square, holes: [expect.any(Array)] }, { exterior: BESIDE }],
    });
    act(() => {
      map().onPathEdit({
        ring: { part: 1, hole: null },
        kind: "move",
        index: 2,
        position: p(-69.96, -32.98),
      });
    });
    fireEvent.click(screen.getByRole("button", { name: "Guardar" }));
    expect(JSON.parse(onSave.mock.calls[0][0].farmCoordinates)[1][0][2]).toEqual(
      [-69.96, -32.98]
    );
  });

  it("goes to typed coordinates", async () => {
    await renderModal();
    type(/^Latitud/, "-33,45");
    type(/^Longitud/, "-70.66");
    fireEvent.click(screen.getByRole("button", { name: "Ir" }));
    expect(map().focus).toMatchObject({ center: { lat: -33.45, lng: -70.66 } });

    type(/^Latitud/, "-120");
    fireEvent.click(screen.getByRole("button", { name: "Ir" }));
    expect(screen.getByText(/latitud entre -90 y 90/)).toBeTruthy();
  });
});

describe("ManualFarmModal's My location", () => {
  const getCurrentPosition = vi.fn();
  const here = p(-70.5, -33.5);
  const locateButton = () => screen.getByRole("button", { name: "Mi ubicación" });
  const answer = (accuracy: number, center = here) =>
    act(() =>
      getCurrentPosition.mock.lastCall![0]({
        coords: { latitude: center.lat, longitude: center.lng, accuracy },
      })
    );
  const refuse = (code: number) =>
    act(() =>
      getCurrentPosition.mock.lastCall![1]({ code, PERMISSION_DENIED: 1 })
    );

  beforeEach(() => {
    getCurrentPosition.mockReset();
    Object.defineProperty(navigator, "geolocation", {
      value: { getCurrentPosition },
      configurable: true,
    });
  });
  afterEach(() => {
    Reflect.deleteProperty(navigator, "geolocation");
  });

  it("asks nothing when the modal opens", async () => {
    await renderModal();
    expect(getCurrentPosition).not.toHaveBeenCalled();
    expect(map().location).toBeNull();
  });

  it("says what the position is for while it searches, and ignores more presses", async () => {
    await renderModal();
    locateButton().focus();
    fireEvent.click(locateButton());
    fireEvent.click(locateButton());

    expect(getCurrentPosition).toHaveBeenCalledOnce();
    expect(locateButton().getAttribute("aria-disabled")).toBe("true");
    // Not `disabled`: the browser would take the focus away from the pressed button
    expect(locateButton()).toHaveProperty("disabled", false);
    expect(document.activeElement).toBe(locateButton());
    expect(locationStatus().textContent).toContain(
      "Monbo no la recibe ni la guarda"
    );
  });

  it("centres the map on the position, with its circle and its accuracy rounded up", async () => {
    await renderModal();
    fireEvent.click(locateButton());
    answer(11.2);

    expect(map().location).toEqual({ center: here, accuracy: 11.2 });
    expect(map().focus).toMatchObject({
      bounds: drawingBounds({ type: "point", center: here }, 150),
    });
    expect(locationStatus().textContent).toContain("precisión ± 12 m");
    expect(locationStatus().textContent).toContain(
      "La marca no es parte de la parcela"
    );
    expect(locateButton().getAttribute("aria-disabled")).toBe("false");
  });

  it("frames a rough position's whole circle, in kilometres", async () => {
    await renderModal();
    fireEvent.click(locateButton());
    answer(2400);

    expect(map().focus).toMatchObject({
      bounds: drawingBounds({ type: "point", center: here }, 2400),
    });
    expect(locationStatus().textContent).toContain("± 2,4 km");
  });

  it("leaves a half drawn polygon as it was", async () => {
    await renderModal();
    act(() => map().onMapClick(square[0]));
    act(() => map().onMapClick(square[1]));
    const before = map().drawing;

    fireEvent.click(locateButton());
    answer(20);

    expect(map().drawing).toEqual(before);
    expect(map().drawing).toEqual(opened([square[0], square[1]]));
  });

  it("places no point and keeps \"Agregar\" disabled in point mode", async () => {
    await renderModal();
    fireEvent.click(screen.getByRole("button", { name: "Punto" }));

    fireEvent.click(locateButton());
    answer(20);

    expect(map().drawing).toBeNull();
    expect(addButton()).toHaveProperty("disabled", true);
  });

  it("saves the same row with or without it", async () => {
    const save = async (useLocation: boolean) => {
      const { onSave } = await renderModal();
      drawSquare();
      if (useLocation) {
        fireEvent.click(locateButton());
        answer(20);
      }
      fillMandatoryFields();
      fireEvent.click(addButton());
      cleanup();
      return onSave.mock.calls[0][0];
    };

    const without = await save(false);
    const withLocation = await save(true);
    expect(withLocation).toEqual(without);
    expect(JSON.stringify(withLocation)).not.toContain("-70.5");
  });

  it.each([
    [1, /no tiene permiso para usar tu ubicación/],
    [2, /No pudimos obtener tu ubicación/],
    [3, /No pudimos obtener tu ubicación/],
  ])("code %i shows its message and the map keeps working", async (code, message) => {
    await renderModal();
    fireEvent.click(locateButton());
    refuse(code);

    expect(screen.getByRole("alert").textContent).toMatch(message);
    expect(map().location).toBeNull();
    expect(locateButton().getAttribute("aria-disabled")).toBe("false");

    act(() => map().onMapClick(square[0]));
    expect(map().drawing).toEqual(opened([square[0]]));
  });

  it("leaves no mark when a press after a success fails", async () => {
    await renderModal();
    fireEvent.click(locateButton());
    answer(20);
    expect(map().location).not.toBeNull();

    fireEvent.click(locateButton());
    refuse(2);

    expect(map().location).toBeNull();
    expect(screen.getByRole("alert")).toBeTruthy();
  });
});

describe("ManualFarmModal with the country's fields", () => {
  const cert = makeCustomField({ id: "cert_rfa", required: true });
  const co = [...defaultUploadFields, cert];
  const sectionOf = (label: RegExp) =>
    field(label).closest("section") as HTMLElement;

  it("requires a custom field, lists it and saves it in attributes", async () => {
    const { onSave } = await renderModal({}, co);
    drawSquare();
    fillMandatoryFields();

    const input = field(/^Certificación RFA/);
    expect(input.required).toBe(true);
    expect(
      within(sectionOf(/^Certificación RFA/)).getByText("Datos de producción")
    ).toBeTruthy();
    expect(footerStatus().textContent).toContain(
      "Faltan datos: Certificación RFA."
    );

    fireEvent.click(addButton());
    expect(onSave).not.toHaveBeenCalled();
    expect(field(/^Certificación RFA/).getAttribute("aria-invalid")).toBe("true");

    type(/^Certificación RFA/, "RFA-123");
    fireEvent.click(addButton());
    expect(onSave).toHaveBeenCalledOnce();
    expect(onSave.mock.calls[0][0].attributes).toEqual({ cert_rfa: "RFA-123" });
  });

  it("gives each custom type its control, and relabels and hides builtins", async () => {
    const fields = [
      ...defaultUploadFields
        .filter((f) => f.id !== "association")
        .map((f) =>
          f.id === "region"
            ? { ...f, label: { es: "Departamento", en: "Department" } }
            : f
        ),
      makeCustomField({ id: "fecha", type: "date", label: { es: "Fecha certificación", en: "Date" } }),
      makeCustomField({ id: "enlace", type: "link", label: { es: "Enlace sello", en: "Link" } }),
      makeCustomField({ id: "arboles", type: "number", label: { es: "Árboles", en: "Trees" } }),
    ] as UploadField[];
    await renderModal({}, fields);

    expect(field(/^Fecha certificación/).type).toBe("date");
    expect(field(/^Enlace sello/).getAttribute("inputmode")).toBe("url");
    expect(field(/^Árboles/).getAttribute("inputmode")).toBe("decimal");
    expect(field(/^Departamento/)).toBeTruthy();
    expect(screen.queryByLabelText(/^Asociación/)).toBeNull();
  });

  it("marks an invalid custom number", async () => {
    const fields = [
      ...defaultUploadFields,
      makeCustomField({ id: "arboles", type: "number", label: { es: "Árboles", en: "Trees" } }),
    ];
    const { onSave } = await renderModal({}, fields);
    drawSquare();
    fillMandatoryFields();
    type(/^Árboles/, "abc");
    fireEvent.click(addButton());
    expect(onSave).not.toHaveBeenCalled();
    expect(screen.getByText(/Escribe los decimales con coma/)).toBeTruthy();
  });

  it("never asks for a document, even when a field says required", async () => {
    const fields = defaultUploadFields.map((f) =>
      f.id === "documents" ? { ...f, required: true } : f
    ) as UploadField[];
    const { onSave } = await renderModal({}, fields);
    drawSquare();
    fillMandatoryFields();
    expect(footerStatus().textContent).not.toContain("Documentos");
    fireEvent.click(addButton());
    expect(onSave).toHaveBeenCalledOnce();
  });

  it("keeps a listed farm's custom values when it is saved", async () => {
    const initialRow: FarmRow = {
      producerName: "Juana Pérez",
      productionDate: "2024-05-01",
      productionQuantity: 10,
      productionQuantityUnit: "kg",
      cropType: "Café",
      coordinatesFormat: "GeoJSON",
      geometryType: "Polygon",
      farmCoordinates: squareCoordinates,
      documents: [],
      attributes: { cert_rfa: "RFA-123" },
    };
    const { onSave } = await renderModal({ initialRow }, co);
    expect(field(/^Certificación RFA/).value).toBe("RFA-123");

    type(/^Nombre productor/, "Otra Persona");
    fireEvent.click(screen.getByRole("button", { name: "Guardar" }));
    expect(onSave).toHaveBeenCalledOnce();
    expect(onSave.mock.calls[0][0]).toMatchObject({
      producerName: "Otra Persona",
      attributes: { cert_rfa: "RFA-123" },
    });
  });

  it.each([
    ["the default fields", defaultUploadFields],
    ["no fields", null],
  ])("shows today's form with %s", async (_, fields) => {
    await renderModal({}, fields);
    expect(field(/^Región/)).toBeTruthy();
    expect(field(/^Asociación/)).toBeTruthy();
    expect(screen.getByRole("button", { name: "Agregar documento" })).toBeTruthy();
  });

  it.each([
    ["the default fields", defaultUploadFields, true],
    ["no fields", null, true],
    [
      "crop type made optional",
      defaultUploadFields.map((item) =>
        item.id === "cropType" ? { ...item, required: false } : item
      ),
      false,
    ],
  ])("marks the crop type as required only when it is, with %s", async (_, fields, required) => {
    await renderModal({}, fields);
    expect(field(/^Tipo de cultivo/).required).toBe(required);
  });
});

describe("parseTextNumber", () => {
  it("reads numbers as the API does, by language", () => {
    expect(parseTextNumber("1.234,5", "es")).toBe(1234.5);
    expect(parseTextNumber("2,5", "es")).toBe(2.5);
    expect(parseTextNumber("1,234.5", "en")).toBe(1234.5);
    expect(parseTextNumber("2.5", "en")).toBe(2.5);
    // Ambiguous or malformed
    expect(parseTextNumber("2.5", "es")).toBeNull();
    expect(parseTextNumber("1,2,3", "en")).toBeNull();
    expect(parseTextNumber("abc", "es")).toBeNull();
  });
});

describe("validateManualFarm", () => {
  it("needs a finished drawing", async () => {
    const i18n = await createTestI18n("es");
    const result = validateManualFarm({
      values: emptyValues(),
      drawing: { type: "polygon", parts: [], open: { vertices: square } },
      t: i18n.t,
      language: "es",
    });
    expect(result.row).toBeNull();
    expect(result.missingGeometry).toBe(true);
    expect(Object.keys(result.fieldErrors).sort()).toEqual([
      "cropType",
      "producerName",
      "productionDate",
      "productionQuantity",
      "productionQuantityUnit",
    ]);
  });
});

describe("ManualFarmModal on a phone", () => {
  const MISSING = [
    "Nombre productor",
    "Fecha producción (inicio)",
    "Cantidad producción",
    "Unidad cantidad producción",
    "Tipo de cultivo",
  ];
  const description = () =>
    document.getElementById(addButton().getAttribute("aria-describedby")!)!
      .textContent;

  it("counts the missing fields in one line", async () => {
    stubViewportWidth(375);
    await renderModal();
    drawSquare();
    press("Continuar");

    expect(footerStatus().textContent).toContain("Faltan 5 datos.");
    type(/^Nombre productor/, "Juana Pérez");
    expect(footerStatus().textContent).toContain("Faltan 4 datos.");
  });

  it("keeps the list for screen readers and the add button's description", async () => {
    stubViewportWidth(375);
    await renderModal();
    drawSquare();
    press("Continuar");

    MISSING.forEach((label) => expect(description()).toContain(label));
  });

  it("gives the map half of the screen's height, at least 300 px", async () => {
    await renderModal();

    // jsdom applies no media queries: the rule is read from the injected styles
    const styles = Array.from(document.querySelectorAll("style"))
      .map((element) => element.textContent)
      .join("");
    expect(styles).toContain("height:max(300px, 50svh)");
  });

  it("lists the missing fields from 600 px up", async () => {
    stubViewportWidth(1440);
    await renderModal();
    drawSquare();

    expect(footerStatus().textContent).toContain(
      `Faltan datos: ${MISSING.join(", ")}.`
    );
    expect(footerStatus().textContent).not.toContain("Faltan 5 datos");
  });
});

describe("ManualFarmModal's two steps on a phone", () => {
  const DRAW = "Paso 1 de 2 · Dibuja";
  const DATA = "Paso 2 de 2 · Datos";
  const heading = (name: string) => screen.queryByRole("heading", { name });
  const producer = () => screen.queryByRole("textbox", { name: /Nombre productor/ });
  const shownMap = () => screen.queryByRole("img", { name: "Mapa de dibujo" });
  const continueButton = () => screen.getByRole("button", { name: "Continuar" });
  const polygon: FarmRow = {
    id: "F1",
    producerName: "Ana",
    cropType: "Cacao",
    productionDate: "2024-05-01",
    productionQuantity: 3,
    productionQuantityUnit: "kg",
    coordinatesFormat: "GeoJSON",
    geometryType: "Polygon",
    farmCoordinates: squareCoordinates,
    documents: [],
  };

  it("opens a new farm on the drawing step, without the farm's fields", async () => {
    stubViewportWidth(375);
    await renderModal();

    expect(heading(DRAW)).toBeTruthy();
    expect(heading(DATA)).toBeNull();
    expect(shownMap()).toBeTruthy();
    expect(producer()).toBeNull();
    expect(continueButton()).toHaveProperty("disabled", true);
    expect(screen.queryByRole("button", { name: "Agregar" })).toBeNull();
  });

  it("keeps Continuar off until the farm is drawn, and says what is missing", async () => {
    stubViewportWidth(375);
    await renderModal();
    act(() => map().onMapClick(square[0]));
    act(() => map().onMapClick(square[1]));

    expect(continueButton()).toHaveProperty("disabled", true);
    expect(footerStatus().textContent).toContain("Dibuja el polígono");
  });

  it("goes to the data step with the focus on its label", async () => {
    stubViewportWidth(375);
    await renderModal();
    drawSquare();
    press("Continuar");

    const label = heading(DATA)!;
    expect(label).toBeTruthy();
    expect(heading(DRAW)).toBeNull();
    expect(producer()).toBeTruthy();
    expect(shownMap()).toBeNull();
    expect(screen.getByRole("button", { name: "Volver al mapa" })).toBeTruthy();
    expect(addButton()).toBeTruthy();
    expect(document.activeElement).toBe(label);
  });

  it("keeps the drawing, the map and the values when going back and forth", async () => {
    stubViewportWidth(375);
    const { onSave } = await renderModal();
    drawSquare();
    press("Continuar");
    type(/^Nombre productor/, "Juana Pérez");
    press("Volver al mapa");

    expect(heading(DRAW)).toBeTruthy();
    expect(screen.getAllByRole("row").length).toBeGreaterThan(4);
    expect(mapMounts).toBe(1);
    press("Continuar");
    expect(field(/^Nombre productor/).value).toBe("Juana Pérez");

    type(/^Fecha producción \(inicio\)/, "2024-05-01");
    type(/^Cantidad producción/, "1.200,5");
    pickUnit("kg (kilogramos)");
    type(/^Tipo de cultivo/, "Café");
    fireEvent.click(addButton());
    expect(onSave.mock.calls[0][0]).toMatchObject({
      geometryType: "Polygon",
      farmCoordinates: squareCoordinates,
      producerName: "Juana Pérez",
    });
  });

  it("asks a point's area on the drawing step, and not on the data step", async () => {
    stubViewportWidth(375);
    await renderModal();
    fireEvent.click(screen.getByRole("button", { name: "Punto" }));
    act(() => map().onMapClick(p(-84.0023, 9.8783)));

    expect(field(/^Superficie/)).toBeTruthy();
    expect(continueButton()).toHaveProperty("disabled", true);
    expect(footerStatus().textContent).toContain("Superficie [hectáreas]");
    type(/^Superficie/, "2,5");
    expect(continueButton()).toHaveProperty("disabled", false);

    press("Continuar");
    expect(screen.queryByRole("textbox", { name: /^Superficie/ })).toBeNull();
    expect(producer()).toBeTruthy();
  });

  it("marks no area on the drawing step and the EUDR fields on the data step", async () => {
    stubViewportWidth(375);
    await renderModal();
    fireEvent.click(screen.getByRole("button", { name: "Punto" }));
    act(() => map().onMapClick(p(-84.0023, 9.8783)));

    expect(screen.queryByLabelText(/^Superficie.*EUDR/)).toBeNull();
    type(/^Superficie/, "2,5");
    press("Continuar");

    expect(field(/^Nombre productor EUDR/)).toBeTruthy();
    expect(field(/^Tipo de cultivo EUDR/)).toBeTruthy();
    expect(screen.queryByLabelText(/^Región EUDR/)).toBeNull();
    expect(
      screen.getByText(
        "EUDR: dato necesario para la debida diligencia EUDR. Puedes agregar la parcela sin él."
      )
    ).toBeTruthy();
  });

  it("marks an area that is not a number and stays on the drawing step", async () => {
    stubViewportWidth(375);
    await renderModal();
    fireEvent.click(screen.getByRole("button", { name: "Punto" }));
    act(() => map().onMapClick(p(-84.0023, 9.8783)));
    type(/^Superficie/, "abc");
    press("Continuar");

    expect(heading(DRAW)).toBeTruthy();
    expect(field(/^Superficie/).getAttribute("aria-invalid")).toBe("true");
    expect(screen.getByText(/decimales con coma/)).toBeTruthy();

    type(/^Superficie/, "2,5");
    press("Continuar");
    // The area check marked nothing else: the data step opens clean
    expect(heading(DATA)).toBeTruthy();
    expect(
      screen
        .getAllByRole("textbox")
        .filter((input) => input.getAttribute("aria-invalid") === "true")
    ).toEqual([]);
  });

  it("opens a listed farm on the data step, and mounts the map when going back", async () => {
    stubViewportWidth(375);
    await renderModal({ initialRow: polygon }, null, { waitForMap: false });

    expect(heading(DATA)).toBeTruthy();
    expect(field(/^Nombre productor/).value).toBe("Ana");
    expect(mapMounts).toBe(0);
    expect(mapProps).toBeNull();

    press("Volver al mapa");
    await screen.findByTestId("drawing-map", {}, { timeout: 10_000 });
    expect(map().drawing).toEqual(closed(square));
    expect(mapMounts).toBe(1);
  });

  it("opens a farm whose geometry can't be edited on the drawing step", async () => {
    stubViewportWidth(375);
    await renderModal({
      initialRow: {
        ...polygon,
        coordinatesFormat: "WKT",
        farmCoordinates: "POLYGON((0 0, 1 0, 1 1, 0 0))",
      },
    });

    expect(heading(DRAW)).toBeTruthy();
    expect(screen.getByText(/no tiene coordenadas GeoJSON/)).toBeTruthy();
  });

  it("goes back to the drawing step when Agregar marks the area", async () => {
    stubViewportWidth(375);
    const { onSave } = await renderModal(
      {
        initialRow: {
          ...polygon,
          geometryType: "Point",
          farmCoordinates: "[-70,-33]",
          area: "abc",
        },
      },
      null,
      { waitForMap: false }
    );
    expect(heading(DATA)).toBeTruthy();
    press("Guardar");

    expect(onSave).not.toHaveBeenCalled();
    expect(heading(DRAW)).toBeTruthy();
    expect(field(/^Superficie/).getAttribute("aria-invalid")).toBe("true");
  });

  it("shows the map and the fields together from 600 px up, with no steps", async () => {
    stubViewportWidth(1440);
    await renderModal();

    expect(heading(DRAW)).toBeNull();
    expect(heading(DATA)).toBeNull();
    expect(screen.queryByRole("button", { name: "Continuar" })).toBeNull();
    expect(shownMap()).toBeTruthy();
    expect(producer()).toBeTruthy();
    expect(screen.getAllByRole("button", { name: "Agregar" })).toHaveLength(1);
  });

  it("shows everything when a phone is turned past 600 px on the data step", async () => {
    const setWidth = stubViewportWidth(375);
    await renderModal();
    drawSquare();
    press("Continuar");
    expect(shownMap()).toBeNull();

    setWidth(1440);
    expect(shownMap()).toBeTruthy();
    expect(producer()).toBeTruthy();
    expect(heading(DATA)).toBeNull();
  });
});

describe("ManualFarmModal's touch wording", () => {
  it("says Toca on a touch screen", async () => {
    stubViewportWidth(375, { touch: true });
    await renderModal();

    expect(screen.getByText(/^Toca el mapa para marcar cada vértice/)).toBeTruthy();
    expect(screen.queryByText(/Haz clic/)).toBeNull();
  });

  it("explains deleting a vertex without a right-click on a touch screen", async () => {
    stubViewportWidth(375, { touch: true });
    await renderModal();
    drawSquare();

    expect(screen.getByText(/tócalo para seleccionarlo y presiona «Borrar vértice»/)).toBeTruthy();
    expect(screen.queryByText(/clic derecho/)).toBeNull();
  });

  it("says Haz clic with a mouse", async () => {
    stubViewportWidth(1440);
    await renderModal();

    expect(screen.getByText(/^Haz clic en el mapa para marcar cada vértice/)).toBeTruthy();
    expect(screen.queryByText(/Toca el mapa/)).toBeNull();
  });
});

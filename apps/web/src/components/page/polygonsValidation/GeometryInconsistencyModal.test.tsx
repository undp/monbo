import { fireEvent, render, screen } from "@testing-library/react";
import { I18nextProvider } from "react-i18next";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { DataContext } from "@/context/DataContext";
import type { InconsistentPolygonData } from "@/interfaces/PolygonValidation";
import { makeFarm, makePolygonFarm } from "@/test/factories";
import { createTestI18n } from "@/test/i18n";
import { router } from "@/test/navigation";
import { makeDataContext } from "@/test/renderWithData";
import type { UploadSource } from "@/utils/uploadSources";
import { GeometryInconsistencyModal } from "./GeometryInconsistencyModal";

vi.mock("@/components/reusable/Map", () => ({
  Map: (props: { objects: unknown }) => (
    <div data-testid="map" data-objects={JSON.stringify(props.objects)} />
  ),
}));

type Geometry = Exclude<InconsistentPolygonData, { type: "overlap" }>;

const SELF_CROSSING: Geometry = {
  type: "invalid_geometry",
  farmIds: ["CO-009"],
  data: { reason: "Self-intersection[-76.35 -0.25]" },
};

const EMPTY: Geometry = { type: "empty_polygon", farmIds: ["CO-010"], data: null };

const HOLES: Geometry = {
  type: "polygon_with_holes",
  farmIds: ["CO-009"],
  data: { holes: 1 },
};

const FARMS = [
  makePolygonFarm({ id: "CO-009" }),
  makeFarm({
    id: "CO-010",
    polygon: { type: "polygon", area: null, details: null },
  }),
];

const LIST: UploadSource[] = [{ kind: "manual", key: "k" } as UploadSource];

const renderModal = async (
  data: Geometry,
  { list = LIST }: { list?: UploadSource[] } = {}
) => {
  const i18n = await createTestI18n("es");
  render(
    <I18nextProvider i18n={i18n}>
      <DataContext.Provider
        value={makeDataContext({
          farmsData: FARMS,
          uploadSources: list,
          farmsSourcesRevision: list.length > 0 ? 1 : null,
        })}
      >
        <GeometryInconsistencyModal
          isOpen
          handleClose={vi.fn()}
          row={{ cells: {}, data }}
        />
      </DataContext.Provider>
    </I18nextProvider>
  );
};

const mapObjects = (): { id: string; type: string; center?: unknown }[] =>
  JSON.parse(screen.getByTestId("map").getAttribute("data-objects")!);

describe("GeometryInconsistencyModal", () => {
  beforeEach(() => {
    router.push.mockClear();
  });

  it("explains the error with its place, and keeps GEOS's text in a closed disclosure", async () => {
    await renderModal(SELF_CROSSING);

    expect(
      screen.getByText("Los bordes se cruzan en lat. -0,25; long. -76,35.")
    ).toBeTruthy();
    const details = screen.getByText(/Self-intersection/).closest("details");
    expect(details).not.toBeNull();
    expect(details!.hasAttribute("open")).toBe(false);
    expect(details!.querySelector("summary")!.textContent).toBe("Mensaje del sistema");
  });

  it("marks the error's place on the map", async () => {
    await renderModal(SELF_CROSSING);

    const point = mapObjects().find(({ id }) => id === "error-point");
    expect(point).toMatchObject({
      type: "circle",
      center: { lat: -0.25, lng: -76.35 },
    });
  });

  it("goes back to the upload list to fix the file", async () => {
    await renderModal(SELF_CROSSING);

    fireEvent.click(screen.getByRole("button", { name: "Corregir y volver a subir" }));

    expect(router.push).toHaveBeenCalledWith("/polygons-validation/upload-data");
  });

  it("offers no way back when the farms didn't come from the list", async () => {
    await renderModal(SELF_CROSSING, { list: [] });

    expect(screen.queryByRole("button", { name: "Corregir y volver a subir" })).toBeNull();
  });

  it("explains an empty polygon without a place nor a manual validation", async () => {
    await renderModal(EMPTY);

    expect(screen.getAllByText("El polígono no tiene vértices").length).toBeGreaterThan(0);
    expect(screen.queryByRole("checkbox")).toBeNull();
    expect(mapObjects().some(({ id }) => id === "error-point")).toBe(false);
  });

  it("explains a polygon with holes, with no place, no system message and no validation", async () => {
    await renderModal(HOLES);

    expect(screen.getByText("Polígono con huecos")).toBeTruthy();
    expect(screen.getByText("El polígono tiene huecos")).toBeTruthy();
    expect(screen.queryByText("Mensaje del sistema")).toBeNull();
    expect(screen.queryByRole("checkbox")).toBeNull();
    expect(mapObjects().some(({ id }) => id === "error-point")).toBe(false);
  });
});

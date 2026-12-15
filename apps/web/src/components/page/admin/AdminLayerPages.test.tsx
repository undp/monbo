import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { I18nextProvider } from "react-i18next";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { listAdminCategories } from "@/api/adminCategories";
import {
  AdminApiError,
  createAdminLayer,
  deleteAdminLayer,
  listAdminLayers,
  setAdminLayerEnabled,
  updateAdminLayer,
} from "@/api/adminLayers";
import { AdminSessionContext } from "@/context/AdminSessionContext";
import { SnackbarContext } from "@/context/SnackbarContext";
import type { AdminCategory, AdminLayer } from "@/interfaces/AdminLayer";
import { makeAdminCategory, makeAdminLayer } from "@/test/factories";
import { createTestI18n } from "@/test/i18n";
import { router } from "@/test/navigation";
import { AdminLayerEditorPageContent } from "./AdminLayerEditorPageContent";
import { AdminLayersPageContent } from "./AdminLayersPageContent";

vi.mock("@/api/adminCategories", () => ({ listAdminCategories: vi.fn() }));
vi.mock("@/api/adminLayers", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/api/adminLayers")>()),
  listAdminLayers: vi.fn(),
  createAdminLayer: vi.fn(),
  updateAdminLayer: vi.fn(),
  setAdminLayerEnabled: vi.fn(),
  deleteAdminLayer: vi.fn(),
}));
// The raster flow has its own states; these tests are about the form and the list.
vi.mock("./RasterUploadSection", () => ({
  RasterUploadSection: ({ category }: { category?: unknown }) => (
    <div data-testid="raster-section" data-category={JSON.stringify(category ?? null)} />
  ),
}));

const session = { token: "t", expiresAt: "2099-01-01T00:00:00Z", country: "CO" };
const openSnackbar = vi.fn();

const protectedAreas = makeAdminCategory({
  id: "protected_areas",
  name: { es: "Áreas protegidas", en: "Protected areas" },
  icon: "shield",
  color: "#0f7c86",
  temporal: false,
});
const frontier = makeAdminCategory({
  id: "frontier",
  name: { es: "Frontera agrícola", en: "Agricultural frontier" },
  polarity: "required",
  temporal: false,
  enabled: false,
});

const withProviders = async (children: React.ReactNode) => {
  const i18n = await createTestI18n("en");
  render(
    <I18nextProvider i18n={i18n}>
      <AdminSessionContext.Provider
        value={{
          session,
          ready: true,
          login: vi.fn(),
          logout: vi.fn(),
          withToken: (call) => call("token"),
        }}
      >
        <SnackbarContext.Provider value={{ openSnackbar }}>{children}</SnackbarContext.Provider>
      </AdminSessionContext.Provider>
    </I18nextProvider>
  );
};

const mockApi = (layers: AdminLayer[], categories: AdminCategory[]) => {
  vi.mocked(listAdminLayers).mockResolvedValue(layers);
  vi.mocked(listAdminCategories).mockResolvedValue({
    categories,
    readable: true,
    errors: [],
  });
};

beforeEach(() => {
  mockApi([makeAdminLayer()], [makeAdminCategory(), protectedAreas, frontier]);
});

describe("layers list", () => {
  it("shows each layer's category", async () => {
    await withProviders(<AdminLayersPageContent />);
    expect(await screen.findByRole("columnheader", { name: "Category" })).toBeTruthy();
    const category = await screen.findByText("Deforestation");
    expect(category).toBeTruthy();
    expect(getComputedStyle(category.closest("td")!).whiteSpace).toBe("nowrap");
  });

  it("shows each layer's name with its alias under it, and its period, under the country's eyebrow", async () => {
    mockApi(
      [
        makeAdminLayer({ id: 1, period_start: "2021-01-01", period_end: "2023-12-31" }),
        makeAdminLayer({
          id: 4,
          category_id: "protected_areas",
          baseline: null,
          compared_against: null,
        }),
        makeAdminLayer({ id: 5, baseline: null, compared_against: null }),
        makeAdminLayer({ id: 7 }),
      ],
      [makeAdminCategory(), protectedAreas]
    );
    await withProviders(<AdminLayersPageContent />);
    await screen.findByText("Admin · Colombia");
    expect(screen.getByRole("heading", { level: 1, name: "Layers" })).toBeTruthy();

    const headers = screen.getAllByRole("columnheader").map((header) => header.textContent);
    expect(headers).toEqual([
      "ID",
      "Layer",
      "Category",
      "Period",
      "Raster",
      "Version",
      "Published",
      "Actions",
    ]);
    const rows = screen.getAllByRole("row").slice(1);
    const cells = (row: HTMLElement) =>
      within(row).getAllByRole("cell").map((cell) => cell.textContent);
    // The name and the alias share a cell
    expect(cells(rows[0])[1]).toBe("IDEAM deforestationIDEAM 2021–2023");
    expect(cells(rows[0])[3]).toBe("2021–2023");
    expect(cells(rows[1])[3]).toBe("Current");
    // A temporal layer without its years
    expect(cells(rows[2])[3]).toBe("—");
    // Years but no coverage dates
    expect(cells(rows[3])[3]).toBe("Not reported by the source");
    expect(rows.some((row) => row.textContent?.includes("→"))).toBe(false);
  });

  it("says why an enabled layer in a disabled category isn't public", async () => {
    mockApi(
      [makeAdminLayer({ id: 4, category_id: "frontier", category_enabled: false, baseline: null, compared_against: null })],
      [makeAdminCategory(), frontier]
    );
    await withProviders(<AdminLayersPageContent />);
    expect(
      await screen.findByText(
        /IDEAM is published, but doesn't appear in the analysis: its category “Agricultural frontier” is disabled\./
      )
    ).toBeTruthy();
    expect(screen.getByText(/Hide it; then enable its category/)).toBeTruthy();
  });

  it("shows a category that doesn't resolve by its id", async () => {
    mockApi(
      [makeAdminLayer({ id: 3, enabled: false, category_id: "wetlands", category_issue: "unknown_category", category_enabled: false })],
      [makeAdminCategory()]
    );
    await withProviders(<AdminLayersPageContent />);
    expect(await screen.findByText("wetlands · doesn't exist")).toBeTruthy();
  });

  it("names invalid index fields and shows a missing version as a dash", async () => {
    mockApi(
      [makeAdminLayer({ id: 4, layer_issue: "invalid_fields", version: null, pixel_size: null })],
      [makeAdminCategory()]
    );
    await withProviders(<AdminLayersPageContent />);
    expect(
      await screen.findByText(
        /IDEAM is published, but doesn't appear in the analysis: its index entry has fields of an invalid type\./
      )
    ).toBeTruthy();
    expect(screen.getByText(/Ask the operations team to fix its entry in the index\./)).toBeTruthy();
    // Row 0 is the header; the version is the third cell from the end.
    const row = screen.getAllByRole("row")[1];
    expect(within(row).getAllByRole("cell").at(-3)?.textContent).toBe("—");
  });

  it("explains why a layer can't be published instead of asking the API", async () => {
    mockApi(
      [makeAdminLayer({ id: 4, enabled: false, category_id: "frontier", category_enabled: false })],
      [makeAdminCategory(), frontier]
    );
    await withProviders(<AdminLayersPageContent />);
    await screen.findByText(/Agricultural frontier/);
    fireEvent.click(screen.getByRole("switch", { name: /Published/ }));
    await waitFor(() =>
      expect(openSnackbar).toHaveBeenCalledWith({
        message:
          "It can't be published: its category “Agricultural frontier” is disabled. Enable its category in Categories, or edit it and choose another one.",
        type: "warning",
      })
    );
    expect(setAdminLayerEnabled).not.toHaveBeenCalled();
  });

  describe("deleting a layer", () => {
    const hidden = () =>
      makeAdminLayer({
        id: 4,
        enabled: false,
        attributes: {
          ...makeAdminLayer().attributes,
          en: { ...makeAdminLayer().attributes.en!, alias: "Test areas" },
        },
      });

    it("deletes a hidden layer once after confirming and shows the API's list", async () => {
      mockApi([makeAdminLayer({ id: 1 }), hidden()], [makeAdminCategory()]);
      vi.mocked(deleteAdminLayer).mockResolvedValue([makeAdminLayer({ id: 1 })]);
      await withProviders(<AdminLayersPageContent />);
      fireEvent.click(await screen.findByRole("button", { name: "Delete Test areas" }));
      fireEvent.click(screen.getByRole("button", { name: "Delete" }));
      await waitFor(() => expect(deleteAdminLayer).toHaveBeenCalledTimes(1));
      expect(vi.mocked(deleteAdminLayer).mock.calls[0].slice(1)).toEqual([4]);
      await waitFor(() => expect(screen.queryByText("Test areas")).toBeNull());
      expect(openSnackbar).toHaveBeenCalledWith({
        message: "You deleted the layer Test areas.",
        type: "success",
      });
    });

    it("turns the trash off for a published layer and says why", async () => {
      await withProviders(<AdminLayersPageContent />);
      const trash = await screen.findByRole("button", { name: "Delete IDEAM" });
      expect((trash as HTMLButtonElement).disabled).toBe(true);
      const reason = "Hide IDEAM to be able to delete it.";
      expect(
        screen.getByRole("button", { name: "Delete IDEAM", description: reason })
      ).toBe(trash);
      expect(screen.queryByText(reason, { ignore: "script, style, [hidden]" })).toBeNull();
      expect(screen.queryByText("Hide it to be able to delete it.")).toBeNull();
    });

    it("gives a hidden layer's trash no reason", async () => {
      mockApi([hidden()], [makeAdminCategory()]);
      await withProviders(<AdminLayersPageContent />);
      const trash = await screen.findByRole("button", {
        name: "Delete Test areas",
        description: "",
      });
      expect((trash as HTMLButtonElement).disabled).toBe(false);
    });

    it("gives a hidden layer's trash no reason while its switch is pending", async () => {
      mockApi([hidden()], [makeAdminCategory()]);
      vi.mocked(setAdminLayerEnabled).mockReturnValue(new Promise(() => {}));
      await withProviders(<AdminLayersPageContent />);
      fireEvent.click(await screen.findByRole("switch", { name: /Published Test areas/ }));
      const trash = await screen.findByRole("button", {
        name: "Delete Test areas",
        description: "",
      });
      expect((trash as HTMLButtonElement).disabled).toBe(true);
    });

    it("closes the modal on Cancel without calling the API", async () => {
      mockApi([hidden()], [makeAdminCategory()]);
      await withProviders(<AdminLayersPageContent />);
      fireEvent.click(await screen.findByRole("button", { name: "Delete Test areas" }));
      fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
      await waitFor(() => expect(screen.queryByRole("button", { name: "Cancel" })).toBeNull());
      expect(deleteAdminLayer).not.toHaveBeenCalled();
    });

    it("keeps the row and shows the API's reason when it refuses", async () => {
      mockApi([hidden()], [makeAdminCategory()]);
      vi.mocked(deleteAdminLayer).mockRejectedValue(
        new AdminApiError(409, "A raster is being uploaded for layer 4; wait for it to end")
      );
      await withProviders(<AdminLayersPageContent />);
      fireEvent.click(await screen.findByRole("button", { name: "Delete Test areas" }));
      fireEvent.click(screen.getByRole("button", { name: "Delete" }));
      await waitFor(() =>
        expect(openSnackbar).toHaveBeenCalledWith({
          message:
            "The layer could not be deleted. The server refused the change: A raster is being uploaded for layer 4; wait for it to end",
          type: "error",
        })
      );
      expect(screen.getByText("Test areas")).toBeTruthy();
    });

    it("opens the editor with the pencil and has no text-only Edit button", async () => {
      await withProviders(<AdminLayersPageContent />);
      fireEvent.click(await screen.findByRole("button", { name: "Edit IDEAM" }));
      expect(router.push).toHaveBeenCalledWith("/en/admin/layers/0");
      expect(screen.queryByRole("button", { name: "Edit" })).toBeNull();
    });
  });
});

describe("layer form", () => {
  it("shows the years only for a temporal category and sends null otherwise", async () => {
    const layer = makeAdminLayer({
      id: 6,
      enabled: false,
      category_id: "protected_areas",
      baseline: null,
      compared_against: null,
    });
    mockApi([layer], [makeAdminCategory(), protectedAreas]);
    vi.mocked(updateAdminLayer).mockResolvedValue(layer);
    await withProviders(<AdminLayerEditorPageContent layerId={6} />);
    expect(await screen.findByText(/doesn't compare years/)).toBeTruthy();
    expect(screen.queryByLabelText(/Forest baseline year/)).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(updateAdminLayer).toHaveBeenCalled());
    expect(vi.mocked(updateAdminLayer).mock.calls[0][2]).toMatchObject({
      category_id: "protected_areas",
      baseline: null,
      compared_against: null,
    });
  });

  it("names and explains the years of a temporal category", async () => {
    mockApi([makeAdminLayer({ id: 6 })], [makeAdminCategory()]);
    await withProviders(<AdminLayerEditorPageContent layerId={6} />);
    expect(await screen.findByLabelText(/Forest baseline year/)).toBeTruthy();
    expect(screen.getByLabelText(/Last loss year/)).toBeTruthy();
    expect(
      screen.getByText("Reference forest. For the EUDR it is 2020: only later loss counts.")
    ).toBeTruthy();
    expect(screen.getByText(/Last year with loss in the raster/)).toBeTruthy();
  });

  it("asks for each text once, with the alias rule", async () => {
    mockApi([makeAdminLayer({ id: 6 })], [makeAdminCategory()]);
    await withProviders(<AdminLayerEditorPageContent layerId={6} />);
    const [spanish] = await screen.findAllByRole("tabpanel");
    const panel = within(spanish);
    expect(panel.getAllByRole("textbox")).toHaveLength(7);
    for (const label of [
      "Nombre",
      "Alias",
      "Cobertura",
      "Fuente",
      "Resolución",
      "Frecuencia de actualización",
    ]) {
      expect(panel.getByRole("textbox", { name: new RegExp(`^${label}`) })).toBeTruthy();
    }
    expect(panel.getByRole("textbox", { name: /^Consideraciones/ })).toBeTruthy();
    for (const removed of [/Fecha del contenido/, /Fecha de publicación/]) {
      expect(panel.queryByRole("textbox", { name: removed })).toBeNull();
    }
    expect(panel.getByRole("textbox", { name: /^Alias/ }).getAttribute("aria-describedby")).toBeNull();
    expect(panel.queryByText(/Solo la sigla, sin años/)).toBeNull();
  });

  it.each([
    ["edit", <AdminLayerEditorPageContent key="edit" layerId={6} />],
    ["create", <AdminLayerEditorPageContent key="create" />],
  ])("puts the considerations and their preview alone in a row, in the %s page", async (_, page) => {
    mockApi([makeAdminLayer({ id: 6 })], [makeAdminCategory()]);
    await withProviders(page);
    for (const panel of await screen.findAllByRole("tabpanel", { hidden: true })) {
      const view = within(panel);
      const editor = view.getByRole("textbox", { name: /^Consideraciones|^Considerations/, hidden: true });
      const preview = view.getByRole("region", { name: /^Vista previa|^Preview/, hidden: true });
      let row = editor.parentElement!;
      while (!row.contains(preview)) row = row.parentElement!;
      const [first, second, ...rest] = Array.from(row.children);
      expect(rest).toHaveLength(0);
      expect(first.contains(editor)).toBe(true);
      expect(second.contains(preview)).toBe(true);
      expect(row.querySelectorAll("input:not([aria-hidden]), textarea:not([aria-hidden])").length).toBe(1);
    }
  });

  it("frames the considerations' preview like the text field beside it", async () => {
    mockApi([makeAdminLayer({ id: 6 })], [makeAdminCategory()]);
    await withProviders(<AdminLayerEditorPageContent layerId={6} />);
    const [panel] = await screen.findAllByRole("tabpanel");
    const preview = within(panel).getByRole("region", { name: /^Vista previa/ });

    const frame = preview.previousElementSibling as HTMLElement;
    expect(frame.tagName).toBe("FIELDSET");
    const style = getComputedStyle(frame);
    expect(style.borderTopColor).toBe("rgb(182, 198, 214)");
    expect(style.borderRadius).toBe("10px");
    expect(style.backgroundColor).toBe("rgb(255, 255, 255)");
  });

  it("refuses an alias with a year without calling the API", async () => {
    const layer = makeAdminLayer({ id: 6, enabled: false });
    mockApi([layer], [makeAdminCategory()]);
    vi.mocked(updateAdminLayer).mockResolvedValue(layer);
    await withProviders(<AdminLayerEditorPageContent layerId={6} />);
    const [spanish] = await screen.findAllByRole("tabpanel");
    fireEvent.change(within(spanish).getByRole("textbox", { name: /^Alias/ }), {
      target: { value: "GFW 2021-2023" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(
      await screen.findByText("Write only the acronym: the years come from the period")
    ).toBeTruthy();
    expect(updateAdminLayer).not.toHaveBeenCalled();
  });

  it("shows no year or date but the resolution in the texts example", async () => {
    mockApi([makeAdminLayer({ id: 6 })], [makeAdminCategory()]);
    await withProviders(<AdminLayerEditorPageContent layerId={6} />);
    fireEvent.click(await screen.findByRole("button", { name: /example of how to fill/i }));
    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByText("IDEAM")).toBeTruthy();
    expect(within(dialog).queryByText(/2020-2023/)).toBeNull();
    expect(within(dialog).getByText("Resolution")).toBeTruthy();
    expect(within(dialog).getByText("30 x 30 meters")).toBeTruthy();
    for (const removed of [/Content date/, /Publish date/]) {
      expect(within(dialog).queryByText(removed)).toBeNull();
    }
  });

  it("shows the editor's sections as cards under the head, with the way back", async () => {
    mockApi([makeAdminLayer({ id: 6 })], [makeAdminCategory()]);
    await withProviders(<AdminLayerEditorPageContent layerId={6} />);

    expect(
      await screen.findByRole("heading", { level: 1, name: "Edit IDEAM deforestation" })
    ).toBeTruthy();
    expect(screen.getByText("Layer ID: 6")).toBeTruthy();
    expect(screen.getByText("Admin · Colombia")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Back to layers" }).getAttribute("href")).toBe(
      "/en/admin/layers"
    );
    expect(
      screen.getAllByRole("heading", { level: 2 }).map((heading) => heading.textContent)
    ).toEqual(["Layer data", "Coverage and dataset", "Texts per language", "Raster"]);
    // The raster section keeps its anchor
    expect(document.getElementById("raster")).toBeTruthy();
  });

  it("hands the raster section the layer's saved category, with its polarity", async () => {
    mockApi([makeAdminLayer({ id: 6, category_id: "frontier" })], [makeAdminCategory(), frontier]);
    await withProviders(<AdminLayerEditorPageContent layerId={6} />);
    const section = await screen.findByTestId("raster-section");
    expect(JSON.parse(section.getAttribute("data-category")!)).toEqual({
      name: "Agricultural frontier",
      polarity: "required",
    });
  });

  it("hands the raster section no category when the layer's is unknown", async () => {
    mockApi([makeAdminLayer({ id: 6, category_id: "wetlands" })], [makeAdminCategory()]);
    await withProviders(<AdminLayerEditorPageContent layerId={6} />);
    const section = await screen.findByTestId("raster-section");
    expect(section.getAttribute("data-category")).toBe("null");
  });

  it("warns in the coverage section to update the dataset fields when the raster is replaced", async () => {
    mockApi([makeAdminLayer({ id: 6 })], [makeAdminCategory()]);
    await withProviders(<AdminLayerEditorPageContent layerId={6} />);
    expect(
      await screen.findByText(/When you replace the layer's raster, update the period/)
    ).toBeTruthy();
  });

  it("saves the typed coverage period and dataset version", async () => {
    const layer = makeAdminLayer({ id: 6, enabled: false });
    mockApi([layer], [makeAdminCategory()]);
    vi.mocked(updateAdminLayer).mockResolvedValue(layer);
    await withProviders(<AdminLayerEditorPageContent layerId={6} />);
    fireEvent.change(await screen.findByLabelText("Period start"), {
      target: { value: "2021-01-01" },
    });
    fireEvent.change(screen.getByLabelText("Period end"), {
      target: { value: "2023-12-31" },
    });
    fireEvent.change(screen.getByLabelText("Dataset version"), {
      target: { value: "GFC-2023-v1.11" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(updateAdminLayer).toHaveBeenCalled());
    expect(vi.mocked(updateAdminLayer).mock.calls[0][2]).toMatchObject({
      period_start: "2021-01-01",
      period_end: "2023-12-31",
      dataset_version: "GFC-2023-v1.11",
      dataset_release_date: null,
    });
  });

  it("sends a stored period unchanged when only the pixel size changes", async () => {
    const layer = makeAdminLayer({
      id: 6,
      enabled: false,
      period_start: "2021-01-01",
      period_end: "2023-12-31",
      dataset_version: "GFC-2023-v1.11",
      dataset_release_date: "2024-04-01",
    });
    mockApi([layer], [makeAdminCategory()]);
    vi.mocked(updateAdminLayer).mockResolvedValue(layer);
    await withProviders(<AdminLayerEditorPageContent layerId={6} />);
    fireEvent.change(await screen.findByLabelText(/Pixel size/), {
      target: { value: "10" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(updateAdminLayer).toHaveBeenCalled());
    expect(vi.mocked(updateAdminLayer).mock.calls[0][2]).toMatchObject({
      pixel_size: 10,
      period_start: "2021-01-01",
      period_end: "2023-12-31",
      dataset_version: "GFC-2023-v1.11",
      dataset_release_date: "2024-04-01",
    });
  });

  it("shows an error and doesn't save when the period starts after it ends", async () => {
    const layer = makeAdminLayer({ id: 6, enabled: false });
    mockApi([layer], [makeAdminCategory()]);
    await withProviders(<AdminLayerEditorPageContent layerId={6} />);
    fireEvent.change(await screen.findByLabelText("Period start"), {
      target: { value: "2023-12-31" },
    });
    fireEvent.change(screen.getByLabelText("Period end"), {
      target: { value: "2021-01-01" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(
      await screen.findByText("The period start can't be after the period end")
    ).toBeTruthy();
    expect(updateAdminLayer).not.toHaveBeenCalled();
  });

  it("doesn't save a new layer without a category", async () => {
    await withProviders(<AdminLayerEditorPageContent />);
    fireEvent.click(await screen.findByRole("button", { name: "Save" }));
    expect(await screen.findByText("Choose a category")).toBeTruthy();
    expect(createAdminLayer).not.toHaveBeenCalled();
  });

  it("locks the category of a published layer", async () => {
    await withProviders(<AdminLayerEditorPageContent layerId={0} />);
    expect(
      await screen.findByText("A published layer can't change category: hide it first.")
    ).toBeTruthy();
    expect(screen.getByLabelText(/Forest baseline year/)).toBeTruthy();
  });
});

describe("admin texts with ' and &", () => {
  const ana = makeAdminCategory({
    id: "ana",
    name: { es: "Bosques & ríos d'Ana", en: "Forests & Ana's rivers" },
    temporal: false,
    enabled: false,
  });

  it("names a disabled category as typed in the list, without escaping it twice", async () => {
    mockApi(
      [makeAdminLayer({ id: 4, category_id: "ana", category_enabled: false, baseline: null, compared_against: null })],
      [makeAdminCategory(), ana]
    );
    await withProviders(<AdminLayersPageContent />);
    expect(
      await screen.findByText(/its category “Forests & Ana's rivers” is disabled\./)
    ).toBeTruthy();
    expect(document.body.innerHTML).not.toMatch(/&amp;amp;|&amp;#39;/);
  });

  it("shows the API's reason when publishing is refused", async () => {
    mockApi(
      [makeAdminLayer({ id: 5, enabled: false })],
      [makeAdminCategory()]
    );
    vi.mocked(setAdminLayerEnabled).mockRejectedValue(
      new AdminApiError(400, "Layer 5 can't be published: its category 'deforestation' is disabled & hidden")
    );
    await withProviders(<AdminLayersPageContent />);
    await screen.findByText("IDEAM");
    fireEvent.click(screen.getByRole("switch", { name: /Published/ }));
    await waitFor(() =>
      expect(openSnackbar).toHaveBeenCalledWith({
        message:
          "The layer's state could not be changed. The server refused the change: Layer 5 can't be published: its category 'deforestation' is disabled & hidden",
        type: "error",
      })
    );
  });

  it("names the category as typed in the editor's notice", async () => {
    const layer = makeAdminLayer({ id: 4, category_id: "ana", category_enabled: false, baseline: null, compared_against: null });
    mockApi([layer], [makeAdminCategory(), ana]);
    await withProviders(<AdminLayerEditorPageContent layerId={4} />);
    expect(
      await screen.findByText(/its category “Forests & Ana's rivers” is disabled\./)
    ).toBeTruthy();
  });

  it("titles the editor with the layer's name as typed", async () => {
    const layer = makeAdminLayer({ id: 4 });
    layer.attributes.en = { ...layer.attributes.en!, name: "Bosque & 'Selva'" };
    mockApi([layer], [makeAdminCategory()]);
    await withProviders(<AdminLayerEditorPageContent layerId={4} />);
    expect(
      await screen.findByRole("heading", { level: 1, name: "Edit Bosque & 'Selva'" })
    ).toBeTruthy();
  });

  it("shows the API's reason for a 409 when saving a layer", async () => {
    const layer = makeAdminLayer({ id: 6, enabled: false });
    mockApi([layer], [makeAdminCategory()]);
    vi.mocked(updateAdminLayer).mockRejectedValue(
      new AdminApiError(409, "Layer raster is unreadable: 'layer-6-v1.tif' & its copy")
    );
    await withProviders(<AdminLayerEditorPageContent layerId={6} />);
    fireEvent.click(await screen.findByRole("button", { name: "Save" }));
    await waitFor(() =>
      expect(openSnackbar).toHaveBeenCalledWith({
        message:
          "The layer could not be saved. The server refused the change: Layer raster is unreadable: 'layer-6-v1.tif' & its copy",
        type: "error",
      })
    );
  });

  it("names the layer as typed when it is published from the list", async () => {
    const layer = makeAdminLayer({ id: 5, enabled: false });
    layer.attributes.en = { ...layer.attributes.en!, alias: "IDEAM & d'Ana <b>x</b>" };
    mockApi([layer], [makeAdminCategory()]);
    vi.mocked(setAdminLayerEnabled).mockResolvedValue({ ...layer, enabled: true });
    await withProviders(<AdminLayersPageContent />);
    await screen.findByText("IDEAM & d'Ana <b>x</b>");
    fireEvent.click(screen.getByRole("switch", { name: /Published/ }));
    await waitFor(() =>
      expect(openSnackbar).toHaveBeenCalledWith({
        message: "Layer IDEAM & d'Ana <b>x</b> published.",
        type: "success",
      })
    );
  });
});

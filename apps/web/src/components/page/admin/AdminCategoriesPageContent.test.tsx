import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { ThemeProvider } from "@mui/material/styles";
import { I18nextProvider } from "react-i18next";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  deleteAdminCategory,
  listAdminCategories,
  setAdminCategoryEnabled,
} from "@/api/adminCategories";
import { AdminApiError, listAdminLayers } from "@/api/adminLayers";
import { setRuntimeConfig } from "@/config/runtime";
import theme from "@/config/theme";
import { AdminSessionContext } from "@/context/AdminSessionContext";
import { SnackbarContext } from "@/context/SnackbarContext";
import type { AdminCategories, AdminLayer } from "@/interfaces/AdminLayer";
import { makeAdminCategory, makeAdminLayer, makeRuntimeConfig} from "@/test/factories";
import { createTestI18n } from "@/test/i18n";
import { router } from "@/test/navigation";
import { AdminCategoriesPageContent } from "./AdminCategoriesPageContent";

vi.mock("@/api/adminCategories", () => ({
  listAdminCategories: vi.fn(),
  setAdminCategoryEnabled: vi.fn(),
  deleteAdminCategory: vi.fn(),
  createAdminCategory: vi.fn(),
  updateAdminCategory: vi.fn(),
}));
vi.mock("@/api/adminLayers", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/api/adminLayers")>()),
  listAdminLayers: vi.fn(),
}));

const session = { token: "t", expiresAt: "2099-01-01T00:00:00Z", country: "CO" };
const openSnackbar = vi.fn();

const frontier = makeAdminCategory({
  id: "frontier",
  name: { es: "Frontera agrícola", en: "Agricultural frontier" },
  polarity: "required",
  temporal: false,
  thresholdPercentage: 5,
});

const renderPage = async (categories: AdminCategories) => {
  vi.mocked(listAdminCategories).mockResolvedValue(categories);
  const i18n = await createTestI18n("en");
  render(
    // The result chips read the app theme's palette.
    <ThemeProvider theme={theme}>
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
          <SnackbarContext.Provider value={{ openSnackbar }}>
            <AdminCategoriesPageContent />
          </SnackbarContext.Provider>
        </AdminSessionContext.Provider>
      </I18nextProvider>
    </ThemeProvider>
  );
};

const named = (alias: string, overrides: Partial<AdminLayer> = {}) => {
  const layer = makeAdminLayer(overrides);
  layer.attributes.en = { ...layer.attributes.en!, alias };
  return layer;
};

const card = (name: string) => within(screen.getByRole("article", { name }));

beforeEach(() => {
  setRuntimeConfig(makeRuntimeConfig({ deforestationThresholdPercentage: 1, overlapThresholdPercentage: 1 }));
  vi.mocked(listAdminLayers).mockResolvedValue([makeAdminLayer()]);
});

describe("AdminCategoriesPageContent", () => {
  it("shows each category with its rule, threshold and results", async () => {
    await renderPage({
      categories: [makeAdminCategory({ layerCount: 1, publishedLayerCount: 1 }), frontier],
      readable: true,
      errors: [],
    });
    await screen.findByRole("article", { name: "Deforestation" });
    expect(card("Deforestation").getByText("Global threshold: 1%")).toBeTruthy();
    expect(card("Agricultural frontier").getByText("Threshold: 5%")).toBeTruthy();
    expect(
      card("Agricultural frontier").getByText(
        "Marks what is allowed: the part of a farm on 0-pixels is a finding."
      )
    ).toBeTruthy();
    expect(
      card("Deforestation").getByText(
        "Marks what to avoid: the part of a farm on 1-pixels is a finding."
      )
    ).toBeTruthy();
    expect(card("Agricultural frontier").getByText("No layers yet.")).toBeTruthy();
  });

  it("lists the cards one under the other, under the country's eyebrow, without a layers table", async () => {
    await renderPage({
      categories: [makeAdminCategory({ layerCount: 1, publishedLayerCount: 1 }), frontier],
      readable: true,
      errors: [],
    });
    await screen.findByRole("article", { name: "Deforestation" });

    expect(screen.getByText("Admin · Colombia")).toBeTruthy();
    expect(screen.getByRole("heading", { level: 1, name: "Categories" })).toBeTruthy();
    expect(screen.getAllByRole("article").map((article) => article.getAttribute("aria-label"))).toEqual([
      "Deforestation",
      "Agricultural frontier",
    ]);
    expect(screen.queryByRole("table")).toBeNull();
    // Each card shows its result texts and its layers
    expect(card("Deforestation").getByText("No findings")).toBeTruthy();
    expect(card("Deforestation").getByText("With findings")).toBeTruthy();
    expect(card("Deforestation").getByText("1 published layer: IDEAM")).toBeTruthy();
  });

  it("opens the editor's page to create or edit a category", async () => {
    await renderPage({ categories: [makeAdminCategory(), frontier], readable: true, errors: [] });
    await screen.findByRole("article", { name: "Agricultural frontier" });

    fireEvent.click(screen.getByRole("button", { name: "New category" }));
    expect(router.push).toHaveBeenCalledWith("/en/admin/categories/new");

    fireEvent.click(card("Agricultural frontier").getByRole("button", { name: "Edit Agricultural frontier" }));
    expect(router.push).toHaveBeenCalledWith("/en/admin/categories/frontier");
  });

  it("locks the switch of a category with published layers and says what to do", async () => {
    await renderPage({
      categories: [makeAdminCategory({ layerCount: 1, publishedLayerCount: 1 })],
      readable: true,
      errors: [],
    });
    const deforestation = within(await screen.findByRole("article", { name: "Deforestation" }));
    expect(
      (deforestation.getByRole("switch") as HTMLInputElement).disabled
    ).toBe(true);
    expect(
      await deforestation.findByText(
        "Hide the published layers to enable or disable this category."
      )
    ).toBeTruthy();
    expect(deforestation.getAllByText(/IDEAM/)).toHaveLength(1);
  });

  it("names each layer once, the published ones apart from the hidden ones", async () => {
    vi.mocked(listAdminLayers).mockResolvedValue([
      named("A", { id: 1 }),
      named("B", { id: 2 }),
      named("C", { id: 3, enabled: false }),
    ]);
    await renderPage({
      categories: [makeAdminCategory({ layerCount: 3, publishedLayerCount: 2 })],
      readable: true,
      errors: [],
    });
    const deforestation = within(await screen.findByRole("article", { name: "Deforestation" }));
    expect(
      await deforestation.findByText("2 published layers: A, B · 1 hidden layer: C")
    ).toBeTruthy();
    for (const name of ["A", "B", "C"]) {
      expect(deforestation.getAllByText(new RegExp(`\\b${name}\\b`))).toHaveLength(1);
    }
  });

  it("shows only the counts when the layers can't be loaded", async () => {
    vi.mocked(listAdminLayers).mockRejectedValue(new Error("down"));
    await renderPage({
      categories: [makeAdminCategory({ layerCount: 1, publishedLayerCount: 1 })],
      readable: true,
      errors: [],
    });
    const deforestation = within(await screen.findByRole("article", { name: "Deforestation" }));
    expect(await deforestation.findByText("1 published layer")).toBeTruthy();
  });

  it("offers one link to the layers page when the card has locks, and none without layers", async () => {
    vi.mocked(listAdminLayers).mockResolvedValue([
      makeAdminLayer({ category_id: "frontier", enabled: false }),
    ]);
    await renderPage({
      categories: [
        makeAdminCategory({ layerCount: 1, publishedLayerCount: 1 }),
        { ...frontier, layerCount: 1 },
        makeAdminCategory({ id: "empty", name: { es: "Vacía", en: "Empty" } }),
      ],
      readable: true,
      errors: [],
    });
    await screen.findByRole("article", { name: "Empty" });
    for (const name of ["Deforestation", "Agricultural frontier"]) {
      const links = card(name).getAllByRole("link", { name: "Go to layers" });
      expect(links).toHaveLength(1);
      expect(links[0].getAttribute("href")).toBe("/en/admin/layers");
    }
    expect(card("Empty").queryByRole("link", { name: "Go to layers" })).toBeNull();
  });

  it("disables an empty category", async () => {
    vi.mocked(setAdminCategoryEnabled).mockResolvedValue({ ...frontier, enabled: false });
    await renderPage({ categories: [makeAdminCategory(), frontier], readable: true, errors: [] });
    const switchInput = await screen.findByRole("switch", {
      name: "Enable the category Agricultural frontier",
    });
    fireEvent.click(switchInput);
    await waitFor(() =>
      expect(setAdminCategoryEnabled).toHaveBeenCalledWith("token", "frontier", false)
    );
    expect(await card("Agricultural frontier").findAllByText("Disabled")).not.toHaveLength(0);
  });

  it("offers no writes when the categories file can't be read", async () => {
    await renderPage({
      categories: [],
      readable: false,
      errors: ["categories.json is not valid JSON"],
    });
    expect(await screen.findByText("categories.json is not valid JSON")).toBeTruthy();
    expect(
      (screen.getByRole("button", { name: "New category" }) as HTMLButtonElement).disabled
    ).toBe(true);
  });

  it("shows the API's reason as text when a switch is refused", async () => {
    vi.mocked(setAdminCategoryEnabled).mockRejectedValue(
      new AdminApiError(400, "Category 'frontier' has published layers (A & B): hide them before disabling it")
    );
    await renderPage({ categories: [makeAdminCategory(), frontier], readable: true, errors: [] });
    fireEvent.click(
      await screen.findByRole("switch", { name: "Enable the category Agricultural frontier" })
    );
    await waitFor(() =>
      expect(openSnackbar).toHaveBeenCalledWith({
        message:
          "The category's state couldn't be changed. The server refused the change: Category 'frontier' has published layers (A & B): hide them before disabling it",
        type: "error",
      })
    );
  });

  describe("deleting a category", () => {
    const withFrontier = (overrides = {}): AdminCategories => ({
      categories: [makeAdminCategory(), { ...frontier, ...overrides }],
      readable: true,
      errors: [],
    });
    const openModal = async () => {
      fireEvent.click(await screen.findByRole("button", { name: "Delete Agricultural frontier" }));
      return within(await screen.findByRole("dialog"));
    };

    it("deletes an empty category after confirming", async () => {
      const full = withFrontier();
      vi.mocked(deleteAdminCategory).mockResolvedValue({ ...full, categories: [full.categories[0]] });
      await renderPage(full);
      const modal = await openModal();
      expect(modal.getByText("Delete the category Agricultural frontier?")).toBeTruthy();
      expect(modal.getByText(/Its id frontier stays reserved/)).toBeTruthy();

      fireEvent.click(modal.getByRole("button", { name: "Delete" }));

      await waitFor(() => expect(screen.queryByRole("article", { name: "Agricultural frontier" })).toBeNull());
      expect(deleteAdminCategory).toHaveBeenCalledTimes(1);
      expect(deleteAdminCategory).toHaveBeenCalledWith("token", "frontier");
      expect(openSnackbar).toHaveBeenCalledWith({
        message: "You deleted the category Agricultural frontier.",
        type: "success",
      });
    });

    it("doesn't call the API when the modal is cancelled", async () => {
      await renderPage(withFrontier());
      const modal = await openModal();
      fireEvent.click(modal.getByRole("button", { name: "Cancel" }));
      await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
      expect(deleteAdminCategory).not.toHaveBeenCalled();
      expect(screen.getByRole("article", { name: "Agricultural frontier" })).toBeTruthy();
    });

    it("gives deforestation the pencil and no trash icon", async () => {
      await renderPage(withFrontier());
      await screen.findByRole("article", { name: "Deforestation" });
      expect(card("Deforestation").getByRole("button", { name: "Edit Deforestation" })).toBeTruthy();
      expect(card("Deforestation").queryByRole("button", { name: "Delete Deforestation" })).toBeNull();
    });

    it("turns the trash icon off for a category with layers and names them", async () => {
      vi.mocked(listAdminLayers).mockResolvedValue([
        makeAdminLayer({ category_id: "frontier", enabled: false }),
      ]);
      await renderPage(withFrontier({ layerCount: 1 }));
      const button = (await screen.findByRole("button", {
        name: "Delete Agricultural frontier",
      })) as HTMLButtonElement;
      expect(button.disabled).toBe(true);
      expect(
        await card("Agricultural frontier").findByText(
          "To delete it, move its layers to another category or delete them."
        )
      ).toBeTruthy();
      expect(card("Agricultural frontier").getAllByText(/IDEAM/)).toHaveLength(1);
      expect(card("Agricultural frontier").getByText("1 hidden layer: IDEAM")).toBeTruthy();
    });

    it("shows the API's reason when the deletion is refused", async () => {
      vi.mocked(deleteAdminCategory).mockRejectedValue(
        new AdminApiError(409, "Category 'frontier' has layers (A): move or delete them first")
      );
      await renderPage(withFrontier());
      const modal = await openModal();
      fireEvent.click(modal.getByRole("button", { name: "Delete" }));
      await waitFor(() =>
        expect(openSnackbar).toHaveBeenCalledWith({
          message:
            "The category couldn't be deleted. The server refused the change: Category 'frontier' has layers (A): move or delete them first",
          type: "error",
        })
      );
      expect(listAdminCategories).toHaveBeenCalledTimes(1);
      await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
      expect(screen.getByRole("article", { name: "Agricultural frontier" })).toBeTruthy();
    });

    it("loads the categories again when it was already deleted", async () => {
      const full = withFrontier();
      vi.mocked(deleteAdminCategory).mockRejectedValue(new AdminApiError(404, "Category not found"));
      await renderPage(full);
      const modal = await openModal();
      vi.mocked(listAdminCategories).mockResolvedValue({ ...full, categories: [full.categories[0]] });
      fireEvent.click(modal.getByRole("button", { name: "Delete" }));
      await waitFor(() => expect(listAdminCategories).toHaveBeenCalledTimes(2));
      await waitFor(() => expect(screen.queryByRole("article", { name: "Agricultural frontier" })).toBeNull());
    });

    it("offers no enabled delete button when the file can't be read", async () => {
      await renderPage({ categories: [frontier], readable: false, errors: ["bad"] });
      const button = (await screen.findByRole("button", {
        name: "Delete Agricultural frontier",
      })) as HTMLButtonElement;
      expect(button.disabled).toBe(true);
    });
  });

  it("shows names with ' and & as typed, and never as HTML", async () => {
    await renderPage({
      categories: [
        makeAdminCategory({
          id: "ana",
          name: { es: "<b>Ríos</b>", en: "Forests & Ana's <b>rivers</b>" },
          description: { es: "<img src=x onerror=alert(1)>", en: "<img src=x onerror=alert(1)>" },
        }),
      ],
      readable: true,
      errors: [],
    });
    const article = await screen.findByRole("article", { name: "Forests & Ana's <b>rivers</b>" });
    expect(
      within(article).getByRole("switch", {
        name: "Enable the category Forests & Ana's <b>rivers</b>",
      })
    ).toBeTruthy();
    expect(within(article).getByText("<img src=x onerror=alert(1)>")).toBeTruthy();
    // React and MUI render it as text: no element comes out of a name or description.
    expect(article.querySelector("b, img")).toBeNull();
  });
});

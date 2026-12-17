import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { ThemeProvider } from "@mui/material/styles";
import { I18nextProvider } from "react-i18next";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createAdminCategory, updateAdminCategory } from "@/api/adminCategories";
import { AdminApiError } from "@/api/adminLayers";
import { AdminSessionContext } from "@/context/AdminSessionContext";
import { SnackbarContext } from "@/context/SnackbarContext";
import type { AdminCategory } from "@/interfaces/AdminLayer";
import { makeAdminCategory, makeAdminLayer } from "@/test/factories";
import theme from "@/config/theme";
import { focusByKeyboard } from "@/test/keyboardFocus";
import { createTestI18n } from "@/test/i18n";
import { router } from "@/test/navigation";
import { CATEGORY_ICON_NAMES } from "@/components/reusable/LayerCategoryIcon";
import { CategoryForm } from "./CategoryForm";
import { CategoryPreview } from "./CategoryPreview";
import { categoryLocks } from "./categoryRules";
import { toCategoryFormValues } from "./categoryFormState";

vi.mock("@/api/adminCategories", () => ({
  createAdminCategory: vi.fn(),
  updateAdminCategory: vi.fn(),
}));

const session = { token: "t", expiresAt: "2099-01-01T00:00:00Z", country: "CO" };
const onSaved = vi.fn();
const openSnackbar = vi.fn();

const renderForm = async (
  category: AdminCategory | null,
  { layers = [makeAdminLayer()] } = {}
) => {
  const i18n = await createTestI18n("en");
  render(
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
            <CategoryForm
              category={category}
              locks={categoryLocks(category, layers, true, "en")}
              globalThreshold={0}
              onCancel={vi.fn()}
              onSaved={onSaved}
            />
          </SnackbarContext.Provider>
        </AdminSessionContext.Provider>
      </I18nextProvider>
    </ThemeProvider>
  );
};

const type = (label: RegExp | string, value: string, index = 0) =>
  fireEvent.change(screen.getAllByLabelText(label)[index], { target: { value } });

/** Fills every required field of a new category except the polarity. */
const fillFrontier = () => {
  type(/^ES/, "Frontera agrícola", 0);
  type(/^EN/, "Agricultural frontier", 0);
  type("No findings · ES *", "Dentro de la frontera agrícola");
  type("No findings · EN *", "Inside the agricultural frontier");
  type("With findings · ES *", "Fuera de la frontera agrícola");
  type("With findings · EN *", "Outside the agricultural frontier");
};

const save = () => fireEvent.click(screen.getByRole("button", { name: "Create category" }));

beforeEach(() => {
  vi.mocked(createAdminCategory).mockImplementation(async (_token, input) =>
    makeAdminCategory({ ...input, thresholdPercentage: input.thresholdPercentage ?? null })
  );
});

// Measured in `pnpm test` on a loaded host (load average 22): this test took 1.8 s
// alone and up to 7.6 s, past the 5 s default. 3x the slowest run.
const SLOW_HOST_TIMEOUT = 23_000;

describe("CategoryForm", () => {
  it("doesn't save a new category without a polarity", async () => {
    await renderForm(null);
    fillFrontier();
    save();
    expect(
      await screen.findByText("Choose what this category's layers mark.")
    ).toBeTruthy();
    expect(createAdminCategory).not.toHaveBeenCalled();
  }, SLOW_HOST_TIMEOUT);

  it("draws a polarity radio's focus ring outside it, over the option's frame", async () => {
    await renderForm(null);
    const radio = screen.getByRole("radio", { name: /What is allowed/ });

    focusByKeyboard(radio);

    const style = getComputedStyle(radio.parentElement as HTMLElement);
    expect(style.outline).toContain("3px solid");
    expect(style.outlineOffset).toBe("2px");
  });

  it("creates a category with the global threshold, leaving its id to the API", async () => {
    await renderForm(null);
    expect(
      screen.getByText(
        "The identifier is made from the Spanish name and can't be changed."
      )
    ).toBeTruthy();
    expect(screen.queryByLabelText(/^Identifier/)).toBeNull();
    fillFrontier();
    fireEvent.click(screen.getByRole("radio", { name: /What is allowed/ }));
    save();
    await waitFor(() => expect(createAdminCategory).toHaveBeenCalled());
    const input = vi.mocked(createAdminCategory).mock.calls[0][1];
    expect(input).toMatchObject({
      polarity: "required",
      temporal: false,
      thresholdPercentage: null,
      name: { es: "Frontera agrícola", en: "Agricultural frontier" },
    });
    expect(input).not.toHaveProperty("id");
    await waitFor(() => expect(onSaved).toHaveBeenCalled());
  });

  it("offers every icon by name and the twelve colors, and saves the ones chosen", async () => {
    await renderForm(null);
    const icons = within(screen.getByRole("group", { name: "Icon" })).getAllByRole("button");
    expect(icons).toHaveLength(26);
    expect(icons.map((icon) => icon.getAttribute("aria-label"))).not.toContain(
      expect.stringContaining("admin:")
    );
    expect(icons.map((icon) => icon.getAttribute("value"))).toEqual(CATEGORY_ICON_NAMES);
    expect(screen.getAllByRole("button", { name: /^Color #/ })).toHaveLength(12);

    fireEvent.click(screen.getByRole("button", { name: "Volcano" }));
    fireEvent.click(screen.getByRole("button", { name: "Color #3949ab" }));
    expect((screen.getByLabelText("Other color") as HTMLInputElement).value).toBe("#3949ab");
    fillFrontier();
    fireEvent.click(screen.getByRole("radio", { name: /What is allowed/ }));
    save();
    await waitFor(() => expect(createAdminCategory).toHaveBeenCalled());
    expect(vi.mocked(createAdminCategory).mock.calls[0][1]).toMatchObject({
      icon: "volcano",
      color: "#3949ab",
    });
  });

  it("locks the polarity and temporal of a category with published layers, naming them", async () => {
    const category = makeAdminCategory({ layerCount: 1, publishedLayerCount: 1 });
    vi.mocked(updateAdminCategory).mockResolvedValue(category);
    await renderForm(category);
    for (const radio of screen.getAllByRole("radio")) {
      expect((radio as HTMLInputElement).disabled).toBe(true);
    }
    expect(screen.getByText(/while layers are published \(IDEAM\)/)).toBeTruthy();
    expect(screen.getByText(/the category has layers \(IDEAM\)/)).toBeTruthy();
    expect((screen.getByRole("switch", { name: /compare two years/ }) as HTMLInputElement).disabled).toBe(
      true
    );
    // The texts and the threshold can still change.
    type("No findings · EN *", "Clean");
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(updateAdminCategory).toHaveBeenCalled());
    expect(vi.mocked(updateAdminCategory).mock.calls[0][1]).toEqual("deforestation");
  });
});

// i18next escapes interpolated values as HTML by default: the API's reasons and the
// admin's names must reach the screen as typed, with their ' and &.
describe("CategoryForm texts with ' and &", () => {
  const createFrontier = () => {
    fillFrontier();
    fireEvent.click(screen.getByRole("radio", { name: /What is allowed/ }));
    save();
  };

  it("shows a 409's reason as text (an unreadable categories file)", async () => {
    vi.mocked(createAdminCategory).mockRejectedValue(
      new AdminApiError(409, "The country's categories file can't be read (not valid JSON) & must be fixed")
    );
    await renderForm(null);
    createFrontier();
    expect(
      await screen.findByText(
        "The category couldn't be saved. The server refused the change: The country's categories file can't be read (not valid JSON) & must be fixed"
      )
    ).toBeTruthy();
    expect(document.body.innerHTML).not.toContain("&amp;amp;");
  });

  it("shows a 400's reason as text (layers that already use the id)", async () => {
    vi.mocked(createAdminCategory).mockRejectedValue(
      new AdminApiError(400, "Category 'frontera_agricola' has published layers (8 & 9): hide them before creating it")
    );
    await renderForm(null);
    createFrontier();
    expect(
      await screen.findByText(
        /Category 'frontera_agricola' has published layers \(8 & 9\): hide them before creating it/
      )
    ).toBeTruthy();
  });

  it("shows a 422's details as text", async () => {
    vi.mocked(createAdminCategory).mockRejectedValue(
      new AdminApiError(422, [
        { loc: ["body", "name", "es"], msg: "Value error, can't contain '<' & '>'" },
      ])
    );
    await renderForm(null);
    createFrontier();
    expect(
      await screen.findByText(/name\.es: Value error, can't contain '<' & '>'/)
    ).toBeTruthy();
  });

  it("names a new category as typed", async () => {
    await renderForm(null);
    type(/^ES/, "Bosques & ríos d'Ana", 0);
    type(/^EN/, "Forests & Ana's rivers", 0);
    type("No findings · ES *", "Sin observaciones");
    type("No findings · EN *", "No findings");
    type("With findings · ES *", "Con observaciones");
    type("With findings · EN *", "With findings");
    fireEvent.click(screen.getByRole("radio", { name: /What must be avoided/ }));
    save();
    await waitFor(() =>
      expect(openSnackbar).toHaveBeenCalledWith({
        message: "Category Forests & Ana's rivers created.",
        type: "success",
      })
    );
  });

  it("names the layers of a lock as typed", async () => {
    const category = makeAdminCategory({ layerCount: 1, publishedLayerCount: 1 });
    const layer = makeAdminLayer();
    layer.attributes.en = { ...layer.attributes.en!, alias: "R&D's layer" };
    await renderForm(category, { layers: [layer] });
    expect(screen.getByText(/while layers are published \(R&D's layer\)/)).toBeTruthy();
  });

  it("says what a polarity change would do to the findings and links to the layers", async () => {
    const category = makeAdminCategory({ layerCount: 1, publishedLayerCount: 1 });
    await renderForm(category);
    expect(
      screen.getByText(
        /IDEAM\): a farm that has findings today could come out without them, and the other way round\. Hide those layers in Layers and come back to this page\./
      )
    ).toBeTruthy();
    expect(screen.getByRole("link", { name: "Go to layers" }).getAttribute("href")).toBe(
      "/en/admin/layers"
    );
  });

  it("offers no link to the layers when no layer is published", async () => {
    await renderForm(makeAdminCategory({ layerCount: 1, publishedLayerCount: 0 }), {
      layers: [makeAdminLayer({ enabled: false })],
    });
    expect(screen.queryByRole("link", { name: "Go to layers" })).toBeNull();
  });
});

describe("CategoryForm leaving for the layers", () => {
  const published = () => makeAdminCategory({ layerCount: 1, publishedLayerCount: 1 });
  // Whether the link's own handler stopped the navigation; jsdom can't navigate.
  const goToLayers = (init: MouseEventInit = {}) => {
    let prevented = false;
    const record = (event: Event) => {
      prevented = event.defaultPrevented;
      event.preventDefault();
    };
    document.addEventListener("click", record, { once: true });
    fireEvent.click(screen.getByRole("link", { name: "Go to layers" }), init);
    return prevented;
  };
  const edit = {
    "a text": () => type("No findings · ES *", "Otro texto"),
    "an icon": () => fireEvent.click(screen.getByRole("button", { name: "Volcano" })),
    "a color": () => fireEvent.click(screen.getByRole("button", { name: "Color #3949ab" })),
  };

  beforeEach(() => {
    router.push.mockClear();
  });

  it.each(Object.keys(edit) as (keyof typeof edit)[])(
    "asks before leaving after editing %s, and keeps editing on request",
    async (kind) => {
      await renderForm(published());
      edit[kind]();
      expect(goToLayers()).toBe(true);
      const modal = within(await screen.findByRole("dialog", { name: "Leave without saving?" }));
      expect(router.push).not.toHaveBeenCalled();
      fireEvent.click(modal.getByRole("button", { name: "Keep editing" }));
      await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
      expect(router.push).not.toHaveBeenCalled();
      expect(updateAdminCategory).not.toHaveBeenCalled();
      if (kind === "a text") {
        expect((screen.getByLabelText("No findings · ES *") as HTMLInputElement).value).toBe(
          "Otro texto"
        );
      }
    }
  );

  it("goes to the layers page when the admin leaves without saving", async () => {
    await renderForm(published());
    edit["a text"]();
    goToLayers();
    const modal = within(await screen.findByRole("dialog"));
    fireEvent.click(modal.getByRole("button", { name: "Leave without saving" }));
    expect(router.push).toHaveBeenCalledWith("/en/admin/layers");
    expect(updateAdminCategory).not.toHaveBeenCalled();
  });

  it("opens no modal when nothing was edited", async () => {
    await renderForm(published());
    expect(goToLayers()).toBe(false);
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("lets a click with Ctrl pass, to open another tab", async () => {
    await renderForm(published());
    edit["a text"]();
    expect(goToLayers({ ctrlKey: true })).toBe(false);
    expect(screen.queryByRole("dialog")).toBeNull();
  });
});

describe("CategoryForm raster explanation", () => {
  const grid = () => within(screen.getByTestId("pixel-grid-preview"));
  const choose = (name: RegExp) => fireEvent.click(screen.getByRole("radio", { name }));

  it("hatches the 1-pixels for what to avoid and the 0-pixels for what is allowed", async () => {
    await renderForm(null);
    expect(screen.queryByTestId("pixel-grid-preview")).toBeNull();
    expect(screen.queryByRole("img", { name: /Example of a farm on a 6 × 6 pixel layer/ })).toBeNull();

    choose(/What must be avoided/);
    const hatched = () => Array.from(document.querySelectorAll("[data-finding]"));
    expect(hatched().length).toBeGreaterThan(0);
    expect(hatched().every((cell) => cell.getAttribute("data-value") === "1")).toBe(true);
    expect(
      screen.getByRole("img", { name: /its part on 1-pixels counts as a finding/ })
    ).toBeTruthy();

    choose(/What is allowed/);
    expect(hatched().length).toBeGreaterThan(0);
    expect(hatched().every((cell) => cell.getAttribute("data-value") === "0")).toBe(true);
    expect(
      screen.getByRole("img", { name: /its part on 0-pixels counts as a finding/ })
    ).toBeTruthy();
  });

  it("states the exact share of the drawn farm", async () => {
    await renderForm(null);
    choose(/What must be avoided/);
    expect(
      grid().getByText("Example: the finding is the part of the farm on 1-pixels, 49.35%.")
    ).toBeTruthy();
    choose(/What is allowed/);
    expect(
      grid().getByText("Example: the finding is the part of the farm on 0-pixels, 50.65%.")
    ).toBeTruthy();
  });

  it("classifies the grid's finding with the form's threshold", async () => {
    await renderForm(null);
    fillFrontier();
    choose(/What must be avoided/);
    // Global threshold 0 in this fixture: the farm is above it.
    expect(grid().getByText(/Outside the agricultural frontier/)).toBeTruthy();
    fireEvent.click(screen.getByRole("checkbox", { name: /Use the global threshold/ }));
    type("Category threshold (%) *", "50");
    expect(grid().getByText("Inside the agricultural frontier")).toBeTruthy();
    expect(grid().queryByText(/Outside the agricultural frontier/)).toBeNull();
  });

  it("explains the threshold and the result texts for the chosen polarity", async () => {
    await renderForm(null);
    expect(
      screen.getByText(/Which part that is depends on what the layers mark\./)
    ).toBeTruthy();
    expect(screen.queryByText(/on 0-pixels, outside what is allowed/)).toBeNull();

    choose(/What is allowed/);
    expect(
      screen.getByText(/its part on 0-pixels, outside what is allowed, is above the threshold/)
    ).toBeTruthy();

    choose(/What must be avoided/);
    expect(
      screen.getByText("Shown when the part of the farm on 1-pixels is above the threshold.")
    ).toBeTruthy();
    expect(
      screen.getByText("Shown when the part of the farm on 1-pixels is not above the threshold.")
    ).toBeTruthy();
  });

  it("explains a locked polarity with its saved value", async () => {
    await renderForm(makeAdminCategory({ layerCount: 1, publishedLayerCount: 1 }));
    expect(screen.getByText(/A farm has findings when its part on 1-pixels is above/)).toBeTruthy();
  });
});

describe("CategoryPreview", () => {
  const renderPreview = async (polarity: "avoid" | "required" | null, threshold = "") => {
    const i18n = await createTestI18n("en");
    const values = {
      ...toCategoryFormValues(),
      name: { es: "Frontera agrícola", en: "Agricultural frontier" },
      polarity,
      useGlobalThreshold: threshold === "",
      threshold,
      resultLabels: {
        ok: { es: "Dentro", en: "Inside" },
        flagged: { es: "Fuera", en: "Outside" },
      },
    };
    return render(
      <I18nextProvider i18n={i18n}>
        <CategoryPreview values={values} globalThreshold={0} />
      </I18nextProvider>
    );
  };

  it("asks for a polarity before showing results", async () => {
    await renderPreview(null);
    expect(screen.getByText("Choose what the layers mark to see the preview.")).toBeTruthy();
    expect(screen.queryByText(/Outside/)).toBeNull();
  });

  it("changes which pixels the example counts with the polarity", async () => {
    const { unmount } = await renderPreview("avoid");
    const preview = () => within(screen.getByRole("region", { name: "Preview" }));
    expect(preview().getByText("Farm with 18% on 1-pixels")).toBeTruthy();
    expect(preview().getByText("18% · Outside")).toBeTruthy();
    expect(preview().getByText("Inside")).toBeTruthy();
    unmount();

    await renderPreview("required");
    expect(preview().getByText("Farm with 18% on 0-pixels")).toBeTruthy();
    expect(preview().queryByText("Farm with 18% on 1-pixels")).toBeNull();
    // The chip reads as the app does, in each language: the share inside.
    expect(preview().getByText("82% inside · Outside")).toBeTruthy();
    expect(preview().getByText("82% dentro · Fuera")).toBeTruthy();
  });

  it("keeps the example above the threshold, and says when nothing can be flagged", async () => {
    const { unmount } = await renderPreview("avoid", "40");
    expect(screen.getByText("Farm with 45% on 1-pixels")).toBeTruthy();
    unmount();
    await renderPreview("avoid", "100");
    expect(screen.getByText("With a 100% threshold no farm has findings.")).toBeTruthy();
  });
});

import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { ThemeProvider } from "@mui/material/styles";
import { I18nextProvider } from "react-i18next";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { getMaps } from "@/api/layerAnalysis";
import { getLayerCategories } from "@/api/layerCategories";
import theme from "@/config/theme";
import { setRuntimeConfig } from "@/config/runtime";
import { DataContext, type DataContextValue } from "@/context/DataContext";
import type { MapData } from "@/interfaces/LayerAnalysis";
import type { LayerCategory } from "@/interfaces/LayerCategory";
import { makeCategory, makeFrontierCategory, makeMap, makeRuntimeConfig} from "@/test/factories";
import { createTestI18n, type TestLocale } from "@/test/i18n";
import { makeDataContext } from "@/test/renderWithData";
import type { DocumentationContent } from "@/utils/documentation";
import { readDocumentation } from "@/utils/documentationContent";
import { MethodologyDocument } from "./MethodologyDocument";

vi.mock("@/api/layerAnalysis", () => ({ getMaps: vi.fn() }));
vi.mock("@/api/layerCategories", () => ({ getLayerCategories: vi.fn() }));

const section = (title: string, body = "") =>
  `## ${title}\n\n:::summary\n- The point of ${title}.\n:::\n\n${body}`;

const CONTENT: DocumentationContent = {
  calculation: section(
    "Calculation",
    "Visible text at 10:30.\n\n:::details[More detail: the formula]\nAbove {{deforestationThreshold}}, step by step.\n:::\n"
  ),
  categories: section("Categories"),
  layers: section("Layers"),
  limits: section("Limits"),
  upload: section("Upload"),
  validation: section("Validation"),
  area: section("Area"),
};

const deforestation = makeCategory({ thresholdPercentage: 2 });
const protectedAreas = makeCategory({
  id: "protected_areas",
  name: { es: "Áreas protegidas", en: "Protected areas" },
  description: { es: "Zonas protegidas por ley.", en: "Areas protected by law." },
  icon: "shield",
  color: "#0f7c86",
  polarity: "avoid",
  thresholdPercentage: 0.5,
  resultLabels: {
    ok: { es: "Fuera de áreas protegidas", en: "Outside protected areas" },
    flagged: { es: "En área protegida", en: "In a protected area" },
  },
  temporal: false,
});

const frontier = makeFrontierCategory({ thresholdPercentage: 10 });

const CONSIDERATIONS_WITH_LINKS =
  "Ver [la fuente](https://example.org/gfw), [esto](javascript:alert(1)), [el admin](/admin) y [el correo](mailto:a@b.c).";

const CATALOG: Record<string, { categories: LayerCategory[]; maps: MapData[] }> = {
  CO: {
    categories: [deforestation, protectedAreas, frontier],
    maps: [
      makeMap({ id: 0, name: "Global Forest Watch", alias: "GFW", country: "CO", coverage: "Global", periodStart: "2021-01-01", periodEnd: "2023-12-31", baseline: 2020, comparedAgainst: 2023, considerations: "### Límites\n\nNo distingue plantaciones. <b>negrita</b>", references: ["https://glad.example.org", "javascript:alert(1)"] }),
      makeMap({ id: 3, name: "IDEAM", alias: null, country: "CO", coverage: "Colombia", source: "Instituto de Hidrología", updateFrequency: "Anual" }),
    ],
  },
  EC: {
    categories: [deforestation],
    maps: [
      makeMap({ id: 2, name: "MAATE", country: "EC", coverage: "Ecuador", considerations: null }),
      makeMap({ id: 7, name: "Cobertura 2024", country: "EC", baseline: null, comparedAgainst: null, resolution: "10 x 10 metros (Sentinel-2)" }),
    ],
  },
  CR: { categories: [deforestation], maps: [] },
};

beforeEach(() => {
  vi.mocked(getLayerCategories).mockReset().mockImplementation(async (country) => CATALOG[country].categories);
  vi.mocked(getMaps).mockReset().mockImplementation(async (_language, country) => CATALOG[country!].maps);
});

const renderDocument = async (
  locale: TestLocale = "es",
  context: Partial<DataContextValue> = {},
  content: DocumentationContent = CONTENT
) => {
  setRuntimeConfig(makeRuntimeConfig({
    overlapThresholdPercentage: 1,
    deforestationThresholdPercentage: 2,
  }));
  const i18n = await createTestI18n(locale);
  const value = makeDataContext({
    availableCountries: ["CO", "CR", "EC"],
    availableCountriesLoaded: true,
    ...context,
  });
  render(
    <ThemeProvider theme={theme}>
      <I18nextProvider i18n={i18n}>
        <DataContext.Provider value={value}>
          <MethodologyDocument content={content} />
        </DataContext.Provider>
      </I18nextProvider>
    </ThemeProvider>
  );
  return value;
};

const layersSection = () => document.getElementById("layers")!;
const limitsSection = () => document.getElementById("limits")!;

describe("MethodologyDocument", () => {
  it("lists the seven sections in the index, in order", async () => {
    await renderDocument();

    const index = screen.getByRole("navigation");
    const links = [...index.querySelectorAll("a")].map((a) => [
      a.textContent,
      a.getAttribute("href"),
    ]);
    expect(links).toEqual([
      ["Calculation", "#calculation"],
      ["Categories", "#categories"],
      ["Layers", "#layers"],
      ["Limits", "#limits"],
      ["Upload", "#upload"],
      ["Validation", "#validation"],
      ["Area", "#area"],
    ]);
  });

  it("marks the section being read in the index", async () => {
    // jsdom has no layout: section tops that put "layers" as the last one under the
    // fixed header, on a page longer than the window (useCurrentSection's own tests
    // cover the scroll and the page's end)
    const tops: Record<string, number> = { calculation: -900, categories: -400, layers: 40 };
    const original = HTMLElement.prototype.getBoundingClientRect;
    const rect = vi
      .spyOn(HTMLElement.prototype, "getBoundingClientRect")
      .mockImplementation(function (this: HTMLElement) {
        if (this.tagName !== "SECTION" || !this.id) return original.call(this);
        return { top: tops[this.id] ?? 2000 } as DOMRect;
      });
    Object.defineProperty(document.documentElement, "scrollHeight", {
      value: 10000,
      configurable: true,
    });
    try {
      await renderDocument("en");
      const index = screen.getByRole("navigation");
      await waitFor(() =>
        expect(within(index).getByRole("link", { name: "Layers" }).getAttribute("aria-current")).toBe(
          "location"
        )
      );
      expect(within(index).getByRole("link", { name: "Calculation" }).getAttribute("aria-current")).toBeNull();
    } finally {
      rect.mockRestore();
      // Back to jsdom's own (0) for the next tests
      delete (document.documentElement as unknown as { scrollHeight?: number }).scrollHeight;
    }
  });

  it("shows the methodology's title in the page's language", async () => {
    await renderDocument("en");
    expect(screen.getByRole("heading", { level: 1, name: "How Monbo works" })).toBeTruthy();
  });

  it("keeps the former deforestation anchor on the calculation section", async () => {
    await renderDocument();

    const anchor = document.getElementById("deforestation");
    expect(anchor).not.toBeNull();
    expect(anchor!.closest("section")!.id).toBe("calculation");
  });

  it("goes to the URL's anchor once the page renders", async () => {
    const scrollIntoView = vi.fn();
    Element.prototype.scrollIntoView = scrollIntoView;
    window.location.hash = "#layers";
    try {
      await renderDocument();

      expect(scrollIntoView).toHaveBeenCalledTimes(1);
      expect(scrollIntoView.mock.contexts[0]).toBe(document.getElementById("layers"));
    } finally {
      window.location.hash = "";
    }
  });

  it("goes to the anchor again once the layers have loaded", async () => {
    const scrollIntoView = vi.fn();
    Element.prototype.scrollIntoView = scrollIntoView;
    window.location.hash = "#upload";
    try {
      await renderDocument();
      await within(layersSection()).findByText("IDEAM");

      // The second scroll runs in an effect after the tables render.
      await waitFor(() => expect(scrollIntoView).toHaveBeenCalledTimes(2));
      const upload = document.getElementById("upload");
      expect(scrollIntoView.mock.contexts).toEqual([upload, upload]);
    } finally {
      window.location.hash = "";
    }
  });

  it("titles each summary in the page's language", async () => {
    await renderDocument("es");
    expect(screen.getAllByText("En resumen")).toHaveLength(7);
  });

  it("titles the summaries in English", async () => {
    await renderDocument("en");
    expect(screen.getAllByText("In short")).toHaveLength(7);
  });

  it("keeps a details block closed until it is clicked", async () => {
    await renderDocument();

    const toggle = screen.getByRole("button", { name: "More detail: the formula" });
    expect(toggle.getAttribute("aria-expanded")).toBe("false");

    fireEvent.click(toggle);

    expect(toggle.getAttribute("aria-expanded")).toBe("true");
  });

  it("opens a details block from the keyboard", async () => {
    await renderDocument();

    // A native <button> in the tab order: the browser turns Enter and Space into
    // a click (jsdom doesn't, so the app run checks the keys themselves).
    const toggle = screen.getByRole("button", { name: "More detail: the formula" });
    expect(toggle.tagName).toBe("BUTTON");
    expect(toggle.getAttribute("tabindex")).not.toBe("-1");
    toggle.focus();
    expect(document.activeElement).toBe(toggle);
  });

  it("fills in a threshold inside a details block", async () => {
    await renderDocument("en");
    expect(screen.getByText("Above 2%, step by step.", { exact: false })).toBeTruthy();
  });

  it("keeps text that looks like a directive", async () => {
    await renderDocument();
    expect(screen.getByText("Visible text at 10:30.")).toBeTruthy();
  });
});

describe("MethodologyDocument categories", () => {
  it.each([
    ["es", "el porcentaje que se muestra es siempre la parte dentro de la capa, con observaciones o sin ellas", "una parcela toda dentro muestra 100%, no 0%, y la del ejemplo, 30%"],
    ["en", "the percentage shown is always the part inside the layer, with findings or without them", "a farm entirely inside shows 100%, not 0%, and the one in the example, 30%"],
  ] as const)(
    "says that what is allowed always shows the part inside (%s)",
    async (locale, shown, example) => {
      await renderDocument(locale, {}, await readDocumentation(locale));
      fireEvent.click(
        within(document.getElementById("categories")!).getByRole("button", {
          name: /^(Más detalle|More detail): (la misma parcela|the same farm)/,
        })
      );
      const categories = (document.getElementById("categories")?.textContent ?? "")
        .replace(/\s+/g, " ");
      expect(categories.toLowerCase()).toContain(shown.toLowerCase());
      expect(categories).toContain(example);
      expect(categories).not.toMatch(/la parte fuera|the part outside/);
    }
  );
});

describe("MethodologyDocument polarity table", () => {
  it.each([
    [
      "es",
      ["La categoría marca…", "Lo que se debe evitar", "Lo permitido"],
      ["Qué es una observación", "La parte de la parcela dentro de la capa", "La parte de la parcela fuera de la capa"],
      "la observación es el 20% que queda fuera",
    ],
    [
      "en",
      ["The category marks…", "What to avoid", "What is allowed"],
      ["What a finding is", "The part of the farm inside the layer", "The part of the farm outside the layer"],
      "the finding is the 20% that falls outside",
    ],
  ] as const)("compares both polarities, with an example below (%s)", async (locale, headers, finding, example) => {
    await renderDocument(locale, {}, await readDocumentation(locale));

    const categories = document.getElementById("categories")!;
    const table = within(categories).getByRole("table");
    expect(within(table).getAllByRole("columnheader").map((th) => th.textContent)).toEqual(headers);
    const rows = within(table).getAllByRole("row");
    expect(rows.map((row) => [...row.children].map((cell) => cell.textContent))).toContainEqual(finding);
    expect(table.closest(".MuiAccordion-root")).toBeNull();

    const paragraph = within(categories).getByText(
      (_, element) =>
        element?.classList.contains("MuiTypography-body1") === true &&
        (element.textContent ?? "").includes(example)
    );
    expect(paragraph.closest(".MuiAccordion-root")).toBeNull();
    expect(table.compareDocumentPosition(paragraph) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });
});

describe("MethodologyDocument percentages", () => {
  it.each([
    ["es", "0% y < 0,1% indican que nada, o casi nada, de la parcela está dentro"],
    ["en", "0% and < 0.1% mean that nothing, or almost nothing, of the farm is inside"],
  ] as const)(
    "says what a zero means for what is allowed (%s)",
    async (locale, meaning) => {
      await renderDocument(locale, {}, await readDocumentation(locale));
      const calculation = document.getElementById("calculation")!;
      fireEvent.click(
        within(calculation).getByRole("button", {
          name: /^(Más detalle: cómo se escriben|More detail: how the percentages)/,
        })
      );
      expect((calculation.textContent ?? "").replace(/\s+/g, " ")).toContain(meaning);
    }
  );
});

describe("MethodologyDocument layers by country", () => {
  it("shows a tab per country, sorted by name, with its silhouette", async () => {
    await renderDocument();

    const tabs = within(layersSection()).getAllByRole("tab");
    expect(tabs.map((tab) => tab.textContent)).toEqual(["Colombia", "Costa Rica", "Ecuador"]);
    for (const tab of tabs) expect(tab.querySelector("svg path")).not.toBeNull();
  });

  it("selects the session's country first", async () => {
    await renderDocument("es", { selectedCountry: "EC" });

    expect(
      within(layersSection()).getByRole("tab", { name: "Ecuador" }).getAttribute("aria-selected")
    ).toBe("true");
    expect(await within(layersSection()).findByText("MAATE")).toBeTruthy();
  });

  it("starts on the first country without a session country", async () => {
    await renderDocument();

    expect(
      within(layersSection()).getByRole("tab", { name: "Colombia" }).getAttribute("aria-selected")
    ).toBe("true");
  });

  it("groups the layers under their categories, in the API's order", async () => {
    await renderDocument();

    const deforestationBlock = await within(layersSection()).findByRole("region", { name: "Deforestación" });
    const protectedBlock = within(layersSection()).getByRole("region", { name: "Áreas protegidas" });
    expect(within(deforestationBlock).getByText("Global Forest Watch")).toBeTruthy();
    expect(within(deforestationBlock).getByText("IDEAM")).toBeTruthy();
    expect(within(protectedBlock).getByText("Todavía no hay capas publicadas en esta categoría.")).toBeTruthy();
    expect(
      deforestationBlock.compareDocumentPosition(protectedBlock) & Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy();
    expect(getLayerCategories).toHaveBeenCalledWith("CO");
    expect(getMaps).toHaveBeenCalledWith("es", "CO");
  });

  it("shows the short name with its years and the coverage period", async () => {
    await renderDocument();

    const row = (await within(layersSection()).findByText("Global Forest Watch")).closest("tr")!;
    expect(row.querySelector('td[data-label="Capa"]')!.textContent).toBe(
      "Global Forest WatchGFW 2021–2023"
    );
    expect(row.querySelector('td[data-label="Período"]')!.textContent).toBe("2021–2023");
  });

  it("states a 'what is allowed' category's rule on the share outside the layer", async () => {
    await renderDocument();

    const block = await within(layersSection()).findByRole("region", { name: "Frontera agrícola" });
    expect(within(block).getByText(/Marca lo permitido/)).toBeTruthy();
    expect(within(block).getByText("Umbral: 10%")).toBeTruthy();
    expect(
      within(block).getByText(/Dentro de la frontera agrícola · fuera de la capa: 10% o menos/)
    ).toBeTruthy();
    expect(
      within(block).getByText(/Fuera de la frontera agrícola · fuera de la capa: más de 10%/)
    ).toBeTruthy();
  });

  it.each([
    ["es", "dentro de la capa: 0%", "dentro de la capa: más de 0%", "fuera de la capa: 0%", "fuera de la capa: más de 0%"],
    ["en", "inside the layer: 0%", "inside the layer: above 0%", "outside the layer: 0%", "outside the layer: above 0%"],
  ] as const)(
    "doesn't speak of less than 0% with a threshold of 0 (%s)",
    async (locale, avoidOk, avoidFlagged, requiredOk, requiredFlagged) => {
      vi.mocked(getLayerCategories).mockResolvedValue([
        { ...protectedAreas, thresholdPercentage: 0 },
        { ...frontier, thresholdPercentage: 0 },
      ]);
      await renderDocument(locale);

      const rulesOf = async (category: LayerCategory) => {
        const block = await within(layersSection()).findByRole("region", {
          name: category.name[locale],
        });
        return (["ok", "flagged"] as const).map((result) => {
          const resultLabel = category.resultLabels[result][locale];
          const chip = within(block).getByText((text) => text.startsWith(`${resultLabel} ·`));
          return chip.textContent!.slice(`${resultLabel} · `.length);
        });
      };
      expect(await rulesOf(protectedAreas)).toEqual([avoidOk, avoidFlagged]);
      expect(await rulesOf(frontier)).toEqual([requiredOk, requiredFlagged]);
    }
  );

  it("explains each category's polarity, threshold and results", async () => {
    await renderDocument();

    const block = await within(layersSection()).findByRole("region", { name: "Áreas protegidas" });
    expect(within(block).getByText("Zonas protegidas por ley.")).toBeTruthy();
    expect(within(block).getByText(/Marca lo que se debe evitar/)).toBeTruthy();
    expect(within(block).getByText("Umbral: 0,5%")).toBeTruthy();
    expect(
      within(block).getByText(/Fuera de áreas protegidas · dentro de la capa: 0,5% o menos/)
    ).toBeTruthy();
    expect(
      within(block).getByText(/En área protegida · dentro de la capa: más de 0,5%/)
    ).toBeTruthy();
  });

  it("shows each layer's coverage, source, period, resolution and update frequency", async () => {
    await renderDocument();

    const row = (await within(layersSection()).findByText("IDEAM")).closest("tr")!;
    const cells = [...row.querySelectorAll("td")].map((cell) => [
      cell.getAttribute("data-label"),
      cell.textContent,
    ]);
    expect(cells).toEqual([
      ["Capa", "IDEAM"],
      ["Cobertura", "Colombia"],
      ["Fuente", "Instituto de Hidrología"],
      ["Período", "No informado por la fuente"],
      ["Resolución", "30 × 30 m"],
      ["Actualización", "Anual"],
    ]);
  });

  it("shows no period for a layer without years or dates", async () => {
    await renderDocument();
    await within(layersSection()).findByText("IDEAM");
    fireEvent.click(within(layersSection()).getByRole("tab", { name: "Ecuador" }));

    const row = (await within(layersSection()).findByText("Cobertura 2024")).closest("tr")!;
    expect(row.querySelector('td[data-label="Período"]')!.textContent).toBe("—");
  });

  it("shows the admin's resolution text in the layer table, whole", async () => {
    await renderDocument();
    await within(layersSection()).findByText("IDEAM");
    fireEvent.click(within(layersSection()).getByRole("tab", { name: "Ecuador" }));

    const row = (await within(layersSection()).findByText("Cobertura 2024")).closest("tr")!;
    expect(row.querySelector('td[data-label="Resolución"]')!.textContent).toBe(
      "10 x 10 metros (Sentinel-2)"
    );
    const fallback = (await within(layersSection()).findByText("MAATE")).closest("tr")!;
    expect(fallback.querySelector('td[data-label="Resolución"]')!.textContent).toBe("30 × 30 m");
  });

  it("switches tabs without changing the session's country", async () => {
    const context = await renderDocument("es", { selectedCountry: "CO" });
    await within(layersSection()).findByText("IDEAM");

    fireEvent.click(within(layersSection()).getByRole("tab", { name: "Ecuador" }));

    expect(await within(layersSection()).findByText("MAATE")).toBeTruthy();
    expect(within(layersSection()).queryByText("IDEAM")).toBeNull();
    expect(context.setSelectedCountry).not.toHaveBeenCalled();
    expect(within(limitsSection()).getByText("Capas de Ecuador")).toBeTruthy();
  });

  it("shows an error with a retry, and keeps the rest of the page", async () => {
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
    vi.mocked(getMaps).mockRejectedValueOnce(new Error("down"));
    await renderDocument();
    consoleError.mockRestore();

    const [alert] = await within(layersSection()).findAllByRole("alert");
    expect(alert.textContent).toContain("No pudimos cargar las capas de Colombia.");
    expect(screen.getByText("Visible text at 10:30.")).toBeTruthy();

    fireEvent.click(within(alert).getByRole("button", { name: "Reintentar" }));

    expect(await within(layersSection()).findByText("IDEAM")).toBeTruthy();
  });

  it("says when a country has no published layers", async () => {
    await renderDocument("es", { selectedCountry: "CR" });

    expect(
      await within(limitsSection()).findByText("Costa Rica todavía no tiene capas publicadas.")
    ).toBeTruthy();
  });
});

describe("MethodologyDocument scope and limits", () => {
  it("shows a layer's considerations and references once opened", async () => {
    await renderDocument();

    const toggle = await within(limitsSection()).findByRole("button", { name: /Global Forest Watch/ });
    expect(toggle.getAttribute("aria-expanded")).toBe("false");
    fireEvent.click(toggle);

    expect(await within(limitsSection()).findByRole("heading", { name: "Límites" })).toBeTruthy();
    const link = within(limitsSection()).getByRole("link", { name: "https://glad.example.org" });
    expect(link.getAttribute("target")).toBe("_blank");
  });

  it("reads a layer's title apart from its category", async () => {
    await renderDocument();

    const toggle = await within(limitsSection()).findByRole("button", {
      name: /^Global Forest Watch\s*,\s*Deforestación$/,
    });
    const separator = Array.from(toggle.querySelectorAll("span")).find(
      (span) => span.textContent === ", "
    );
    expect(separator).toBeTruthy();
    expect(getComputedStyle(separator as Element).clip).toBe("rect(0px 0px 0px 0px)");
  });

  it("shows HTML and non-web references as text", async () => {
    await renderDocument();

    fireEvent.click(await within(limitsSection()).findByRole("button", { name: /Global Forest Watch/ }));

    const considerations = await within(limitsSection()).findByText(/No distingue plantaciones/);
    expect(considerations.querySelector("b")).toBeNull();
    expect(within(limitsSection()).getByText("javascript:alert(1)").tagName).toBe("SPAN");
  });

  it("leaves a table's bars and tildes in a layer's considerations as text", async () => {
    vi.mocked(getMaps).mockResolvedValue([
      makeMap({ id: 2, name: "MAATE", country: "CO", considerations: "| Año | Valor |\n| --- | --- |\n| 2020 | ~10~ |" }),
    ]);
    await renderDocument();
    fireEvent.click(await within(limitsSection()).findByRole("button", { name: /MAATE/ }));

    const considerations = await within(limitsSection()).findByText(/\| 2020 \| ~10~ \|/);
    expect(considerations.querySelector("table, del")).toBeNull();
    expect(within(limitsSection()).queryByRole("table")).toBeNull();
  });

  it("links only the web addresses of a layer's considerations", async () => {
    CATALOG.EC.maps[0].considerations = CONSIDERATIONS_WITH_LINKS;
    try {
      await renderDocument("es", { selectedCountry: "EC" });
      fireEvent.click(await within(limitsSection()).findByRole("button", { name: /MAATE/ }));
      await within(limitsSection()).findByText("la fuente");

      const links = within(limitsSection()).getAllByRole("link");
      expect(links.map((link) => [link.textContent, link.getAttribute("href")])).toEqual([
        ["la fuente", "https://example.org/gfw"],
      ]);
      expect(links[0].getAttribute("target")).toBe("_blank");
      for (const text of ["esto", "el admin", "el correo"]) {
        expect(within(limitsSection()).getByText(text).closest("a")).toBeNull();
      }
    } finally {
      CATALOG.EC.maps[0].considerations = null;
    }
  });

  it("says when a layer has no considerations", async () => {
    await renderDocument("es", { selectedCountry: "EC" });

    fireEvent.click(await within(limitsSection()).findByRole("button", { name: /MAATE/ }));

    expect(
      await within(limitsSection()).findByText("Esta capa no tiene consideraciones publicadas.")
    ).toBeTruthy();
  });

  it.each([
    ["es", "corresponde al operador"],
    ["en", "belongs to the operator"],
  ] as const)(
    "words the result as a finding, never as deforestation-free (%s)",
    async (locale, operatorSentence) => {
      await renderDocument(locale, {}, await readDocumentation(locale));

      const text = (document.body.textContent ?? "").toLowerCase();
      expect(text).not.toContain("libre de deforestación");
      expect(text).not.toContain("deforestation-free");
      expect(text).toContain(operatorSentence);
    }
  );
});

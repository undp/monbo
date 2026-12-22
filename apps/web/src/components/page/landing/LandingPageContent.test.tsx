import { useContext, useState, type ReactNode } from "react";
import { act, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { saveAs } from "file-saver";
import type { UploadField } from "@/interfaces/UploadField";
import defaultFields from "@/test/fixtures/defaultUploadFields.json";
import { DataContext } from "@/context/DataContext";
import { makeFarm } from "@/test/factories";
import { router } from "@/test/navigation";
import { animationTimings, rulesOf } from "@/test/injectedRules";
import { renderLanding } from "@/test/renderLanding";
import { LandingPageContent } from "./LandingPageContent";

// Counts the renders of the steps, around the real (memoized) component.
const stepRenders = vi.hoisted(() => vi.fn());
vi.mock("./LandingSteps", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./LandingSteps")>();
  const { createElement, memo } = await import("react");
  type Props = Parameters<typeof actual.LandingSteps>[0];
  return {
    LandingSteps: memo(function CountedSteps(props: Props) {
      stepRenders();
      return createElement(actual.LandingSteps, props);
    }),
  };
});

// Counts the renders of the cards: they follow their parent, not the context.
const cardRenders = vi.hoisted(() => vi.fn());
vi.mock("./StepCard", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./StepCard")>();
  const { createElement } = await import("react");
  type Props = Parameters<typeof actual.StepCard>[0];
  return {
    ...actual,
    StepCard: (props: Props) => {
      cardRenders();
      return createElement(actual.StepCard, props);
    },
  };
});

vi.mock("file-saver", () => ({ saveAs: vi.fn() }));

const stepButton = (name: string) => screen.getByRole("button", { name });

describe("LandingPageContent", () => {
  beforeEach(() => vi.clearAllMocks());

  it("shows the hero, the three steps and the start bar", async () => {
    await renderLanding(<LandingPageContent />, { selectedCountry: "CO" });

    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(
      "Revisa tu producción en 3 pasos."
    );
    for (const badge of [
      "Gratis y de libre acceso",
      "Sin registro",
      "No guardamos tus datos",
    ]) {
      expect(screen.getByText(badge)).toBeTruthy();
    }
    expect(
      screen.getAllByRole("heading", { level: 3 }).map((heading) => heading.textContent)
    ).toEqual([
      "Paso 1: Valida tus polígonos",
      "Paso 2: Análisis territorial",
      "Paso 3: Descarga tu reporte",
    ]);
    const reportCard = within(screen.getByTestId("step-3"));
    expect(reportCard.getByText("Para presentar en tu proceso de debida diligencia.")).toBeTruthy();
    expect(reportCard.queryByText(/EUDR/)).toBeNull();
    expect(stepButton("Empezar en Colombia")).toBeTruthy();
    expect(screen.queryByText(/mapas disponibles/i)).toBeNull();
  });

  it("keeps the steps before the start bar in the DOM and puts the start bar first below md", async () => {
    await renderLanding(<LandingPageContent />, { selectedCountry: "CO" });

    const steps = screen.getByTestId("step-1");
    const startBar = screen.getByRole("group", { name: "¿Dónde produces?" }).parentElement!;
    const wrapper = startBar.parentElement!;
    expect(wrapper.contains(steps)).toBe(true);
    expect(
      steps.compareDocumentPosition(startBar) & Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy();
    expect(rulesOf(wrapper)).toMatch(/flex-direction:column/);
    expect(rulesOf(startBar)).toMatch(/order:-1/);
    expect(rulesOf(startBar)).toMatch(/order:0/);
    expect(rulesOf(steps.parentElement!)).toMatch(
      /min-width:600px\)\{[^}]*grid-template-columns:1fr auto 1fr auto 1fr/
    );
  });

  it("changes the country without rendering the steps again", async () => {
    await renderLanding(<LandingPageContent />, { selectedCountry: "CO" });
    const firstCard = screen.getByTestId("step-1");
    const rendersBefore = stepRenders.mock.calls.length;
    expect(rendersBefore).toBeGreaterThan(0);

    fireEvent.click(stepButton("Costa Rica"));

    expect(stepButton("Empezar en Costa Rica")).toBeTruthy();
    expect(stepRenders.mock.calls.length).toBe(rendersBefore);
    // Same DOM node: the entrance animation doesn't replay.
    expect(screen.getByTestId("step-1")).toBe(firstCard);
  });

  it("keeps the category chips when the country changes", async () => {
    await renderLanding(<LandingPageContent />, { selectedCountry: "CO" });
    fireEvent.click(stepButton("Costa Rica"));

    for (const chip of ["Deforestación", "Áreas protegidas", "Frontera agrícola"]) {
      expect(screen.getByText(chip)).toBeTruthy();
    }
  });

  it("lists the input formats on step 1 and the output formats on step 3", async () => {
    await renderLanding(<LandingPageContent />, { selectedCountry: "CO" });

    const step1 = within(screen.getByTestId("step-1"));
    for (const chip of ["Excel", "GeoJSON · KML", "Shapefile", "Dibujo en mapa"]) {
      expect(step1.getByText(chip)).toBeTruthy();
    }
    const step3 = within(screen.getByTestId("step-3"));
    for (const chip of ["PDF", "GeoJSON"]) {
      expect(step3.getByText(chip)).toBeTruthy();
    }
  });

  it("recommends starting with step 1", async () => {
    await renderLanding(<LandingPageContent />, { selectedCountry: "CO" });

    expect(
      screen.getByText(
        "Te recomendamos partir por el paso 1. Si ya tienes tus polígonos validados, puedes ir directo al 2."
      )
    ).toBeTruthy();
  });

  it.each([
    ["Valida tus polígonos", "/polygons-validation/upload-data"],
    ["Análisis territorial", "/territorial-analysis/upload-data"],
    ["Empezar en Colombia", "/polygons-validation/upload-data"],
  ])("%s opens its stage without farms", async (name, path) => {
    await renderLanding(<LandingPageContent />, { selectedCountry: "CO" });

    fireEvent.click(stepButton(name));

    expect(router.push).toHaveBeenCalledWith(path);
  });

  describe("without a country", () => {
    const explanation = () => screen.findByText("Primero elige el país de producción");

    it.each([
      "Empezar",
      "Valida tus polígonos",
      "Análisis territorial",
      /^Descargar plantilla/,
    ])("%s opens the country prompt", async (name) => {
      await renderLanding(<LandingPageContent />);

      fireEvent.click(screen.getByRole("button", { name }));

      expect(await explanation()).toBeTruthy();
      expect(router.push).not.toHaveBeenCalled();
      expect(saveAs).not.toHaveBeenCalled();
    });

    it("opens the prompt without rendering the steps again", async () => {
      await renderLanding(<LandingPageContent />);
      const rendersBefore = stepRenders.mock.calls.length;
      const cardsBefore = cardRenders.mock.calls.length;

      fireEvent.click(stepButton("Empezar"));
      await explanation();

      expect(stepRenders.mock.calls.length).toBe(rendersBefore);
      expect(cardRenders.mock.calls.length).toBe(cardsBefore);
    });

    it("lets the user choose a country and continue without pressing the card again", async () => {
      await renderLanding(<LandingPageContent />);

      fireEvent.click(stepButton("Análisis territorial"));
      await explanation();
      const modal = within(screen.getByRole("dialog"));
      expect(router.push).not.toHaveBeenCalled();

      fireEvent.click(modal.getByRole("button", { name: "Ecuador" }));
      fireEvent.click(modal.getByRole("button", { name: "Continuar en Ecuador" }));

      expect(router.push).toHaveBeenCalledExactlyOnceWith("/territorial-analysis/upload-data");
      await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    });

    it("does not ask again after closing the prompt and choosing in the start bar", async () => {
      await renderLanding(<LandingPageContent />);
      fireEvent.click(stepButton("Análisis territorial"));
      await explanation();
      fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Cancelar" }));
      await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
      expect(router.push).not.toHaveBeenCalled();

      fireEvent.click(screen.getByRole("button", { name: "Ecuador" }));
      fireEvent.click(stepButton("Análisis territorial"));

      expect(screen.queryByRole("dialog")).toBeNull();
      expect(router.push).toHaveBeenCalledExactlyOnceWith("/territorial-analysis/upload-data");
    });
  });

  it("asks about the loaded data before opening a stage", async () => {
    await renderLanding(<LandingPageContent />, {
      selectedCountry: "CO",
      context: { farmsData: [makeFarm()] },
    });

    fireEvent.click(stepButton("Análisis territorial"));

    expect(
      await screen.findByText(
        "Usarás los mismos datos en el análisis territorial"
      )
    ).toBeTruthy();
    expect(router.push).not.toHaveBeenCalled();
  });

  it("can't press step 3", async () => {
    await renderLanding(<LandingPageContent />, { selectedCountry: "CO" });

    expect(screen.queryByRole("button", { name: "Descarga tu reporte" })).toBeNull();
    fireEvent.click(screen.getByTestId("step-3"));
    expect(router.push).not.toHaveBeenCalled();
  });

  it.each([
    ["es", "Descargar plantilla", "m1-upload-file-template-co-es.xlsx"],
    ["en", "Download template", "m1-upload-file-template-co-en.xlsx"],
  ] as const)("downloads the %s template", async (locale, name, file) => {
    await renderLanding(<LandingPageContent />, {
      locale,
      selectedCountry: "CO",
      context: { uploadFields: defaultFields as UploadField[] },
    });

    fireEvent.click(screen.getByRole("button", { name: new RegExp(`^${name}`) }));

    await waitFor(() => expect(saveAs).toHaveBeenCalledTimes(1));
    expect(vi.mocked(saveAs).mock.calls[0][1]).toBe(file);
  });

  it("disables the template download with a message when the fields failed", async () => {
    await renderLanding(<LandingPageContent />, {
      selectedCountry: "CO",
      context: { uploadFieldsError: true },
    });

    const download = screen.getByRole("button", { name: /^Descargar plantilla/ });
    expect((download as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByRole("status").textContent).toContain("Colombia");
  });

  it("keeps the steps still when the fields arrive and the country changes", async () => {
    let deliverFields: () => void = () => {};
    const FieldsArrive = ({ children }: { children: ReactNode }) => {
      const outer = useContext(DataContext);
      const [uploadFields, setUploadFields] = useState<UploadField[] | null>(null);
      deliverFields = () => setUploadFields(defaultFields as UploadField[]);
      return (
        <DataContext.Provider value={{ ...outer, uploadFields }}>
          {children}
        </DataContext.Provider>
      );
    };
    await renderLanding(
      <FieldsArrive>
        <LandingPageContent />
      </FieldsArrive>,
      { selectedCountry: "CO" }
    );
    const rendersBefore = stepRenders.mock.calls.length;
    const cardsBefore = cardRenders.mock.calls.length;
    expect(cardsBefore).toBeGreaterThan(0);
    const download = screen.getByRole("button", { name: /^Descargar plantilla/ });
    expect((download as HTMLButtonElement).disabled).toBe(true);

    act(() => deliverFields());
    fireEvent.click(stepButton("Costa Rica"));

    expect(
      (screen.getByRole("button", { name: /^Descargar plantilla/ }) as HTMLButtonElement)
        .disabled
    ).toBe(false);
    expect(stepRenders.mock.calls.length).toBe(rendersBefore);
    expect(cardRenders.mock.calls.length).toBe(cardsBefore);
  });

  it.each([
    ["es", /^Ver ejemplo de reporte/, "/files/examples/es/ejemplo-reporte.pdf"],
    ["en", /^See a sample report/, "/files/examples/en/example-report.pdf"],
  ] as const)("opens the %s sample report in a new tab", async (locale, name, href) => {
    await renderLanding(<LandingPageContent />, { locale, selectedCountry: "CO" });

    const link = screen.getByRole("link", { name });
    expect(link.getAttribute("href")).toBe(href);
    expect(link.getAttribute("target")).toBe("_blank");
  });

  it("links to the methodology", async () => {
    await renderLanding(<LandingPageContent />, { locale: "en", selectedCountry: "CO" });

    expect(screen.getByRole("link", { name: "How it works" }).getAttribute("href")).toBe(
      "/en/documentation"
    );
    expect(
      screen.getByRole("link", { name: "See layers by country" }).getAttribute("href")
    ).toBe("/en/documentation#layers");
  });

  it.each(["How it works", "See layers by country"])(
    "ends the internal link %s in an arrow that stays in the tab",
    async (name) => {
      await renderLanding(<LandingPageContent />, { locale: "en", selectedCountry: "CO" });

      const text = screen.getByRole("link", { name }).textContent;
      expect(text).toContain("→");
      expect(text).not.toContain("↗");
    }
  );

  it("keeps the new-tab arrow on the sample report link", async () => {
    await renderLanding(<LandingPageContent />, { locale: "en", selectedCountry: "CO" });

    expect(screen.getByRole("link", { name: /^See a sample report/ }).textContent).toContain("↗");
  });

  it("the step cards finish rising within 400 ms", async () => {
    await renderLanding(<LandingPageContent />, { selectedCountry: "CO" });

    const timings = animationTimings(rulesOf(screen.getByTestId("step-1").parentElement!));

    expect(timings.length).toBeGreaterThanOrEqual(3);
    for (const [duration, delay] of timings) expect(duration + delay).toBeLessThan(0.4);
  });

  it("draws the focus ring in white on the hero and in blue on the step cards", async () => {
    await renderLanding(<LandingPageContent />, { selectedCountry: "CO" });

    const ringOf = (element: Element) =>
      getComputedStyle(element).getPropertyValue("--monbo-focus-ring");
    expect(ringOf(screen.getByRole("link", { name: /Cómo funciona/ }))).toBe("#ffffff");
    expect(ringOf(stepButton("Valida tus polígonos"))).toBe("");
  });

  it("rings a step card inside its edge when its button has the focus", async () => {
    await renderLanding(<LandingPageContent />, { selectedCountry: "CO" });

    const rules = rulesOf(screen.getByTestId("step-1"));
    expect(rules).toMatch(
      /:has\(\.step-open:focus-visible\)\{outline:3px solid var\(--monbo-focus-ring, #0d64a0\);outline-offset:-3px/
    );
  });

  it("skips the entrance under reduced motion", async () => {
    await renderLanding(<LandingPageContent />, { selectedCountry: "CO" });

    expect(rulesOf(screen.getByTestId("step-1").parentElement!)).toMatch(
      /prefers-reduced-motion: ?reduce\)\{[^@]*animation:none/
    );
  });
});

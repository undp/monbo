import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { makeMapResults } from "@/test/factories";
import { renderLanding } from "@/test/renderLanding";
import { LandingStart } from "./LandingStart";

const env = vi.hoisted(() => ({ contactUrl: null as string | null }));
vi.mock("@/config/env", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/config/env")>();
  return {
    ...actual,
    get CONTACT_URL() {
      return env.contactUrl;
    },
  };
});

const pills = () =>
  within(screen.getByRole("group", { name: "¿Dónde produces?" })).getAllByRole("button");
const pill = (name: string) => screen.getByRole("button", { name });
const startButton = () => screen.getByRole("button", { name: /^Empezar/ });

const dialog = () => screen.queryByRole("dialog");

describe("LandingStart", () => {
  it("shows one pill per available country, by name, with its silhouette", async () => {
    await renderLanding(<LandingStart onStart={vi.fn()} />, { selectedCountry: "CO" });

    expect(pills().map((button) => button.textContent)).toEqual([
      "Colombia",
      "Costa Rica",
      "Ecuador",
    ]);
    for (const button of pills()) {
      expect(button.querySelector("svg path")?.getAttribute("d")).toMatch(/^M/);
    }
  });

  it("selects no country when the user arrives without one", async () => {
    await renderLanding(<LandingStart onStart={vi.fn()} />);

    for (const button of pills()) {
      expect(button.getAttribute("aria-pressed")).toBe("false");
    }
    expect(startButton().textContent).toBe("Empezar");
    expect(startButton().hasAttribute("disabled")).toBe(false);
  });

  it("selects no country either when only one is available", async () => {
    await renderLanding(<LandingStart onStart={vi.fn()} />, {
      context: { availableCountries: ["CR"] },
    });

    expect(pill("Costa Rica").getAttribute("aria-pressed")).toBe("false");
    expect(startButton().textContent).toBe("Empezar");
    expect(startButton().hasAttribute("disabled")).toBe(false);
  });

  it("changes the country and the button's label", async () => {
    await renderLanding(<LandingStart onStart={vi.fn()} />, { selectedCountry: "CO" });

    fireEvent.click(pill("Ecuador"));

    expect(pill("Ecuador").getAttribute("aria-pressed")).toBe("true");
    expect(pill("Colombia").getAttribute("aria-pressed")).toBe("false");
    expect(startButton().textContent).toBe("Empezar en Ecuador");
  });

  it("is usable with the keyboard: the pills are buttons", async () => {
    await renderLanding(<LandingStart onStart={vi.fn()} />, { selectedCountry: "CO" });

    const costaRica = pill("Costa Rica");
    costaRica.focus();
    expect(document.activeElement).toBe(costaRica);
    expect(costaRica.tagName).toBe("BUTTON");
  });

  it("starts the flow", async () => {
    const onStart = vi.fn();
    await renderLanding(<LandingStart onStart={onStart} />, { selectedCountry: "EC" });

    fireEvent.click(startButton());

    expect(onStart).toHaveBeenCalledOnce();
  });

  it("asks for a restart once an analysis exists", async () => {
    await renderLanding(<LandingStart onStart={vi.fn()} />, {
      selectedCountry: "CO",
      context: { territorialAnalysisResults: [makeMapResults(1, {})] },
    });

    fireEvent.click(pill("Ecuador"));

    expect(await screen.findByText("Cambiar de país reinicia el análisis")).toBeTruthy();
    // The open modal hides the page from the accessibility tree.
    expect(
      screen.getByRole("button", { name: "Colombia", hidden: true }).getAttribute("aria-pressed")
    ).toBe("true");
  });

  it("shows a loading state until the countries arrive", async () => {
    await renderLanding(<LandingStart onStart={vi.fn()} />, {
      context: { availableCountriesLoaded: false, availableCountries: [] },
    });

    expect(screen.getByRole("group", { name: "¿Dónde produces?" }).getAttribute("aria-busy")).toBe(
      "true"
    );
    expect(startButton().hasAttribute("disabled")).toBe(true);
    expect(startButton().textContent).toBe("Empezar");
  });

  it("asks to reload when the countries can't be fetched", async () => {
    await renderLanding(<LandingStart onStart={vi.fn()} />, {
      context: {
        availableCountriesLoaded: false,
        availableCountriesError: true,
        availableCountries: [],
      },
    });

    expect(screen.getByRole("status").textContent).toBe(
      "No pudimos cargar los países. Recarga la página para intentarlo de nuevo."
    );
  });

  it("says when no country is available", async () => {
    await renderLanding(<LandingStart onStart={vi.fn()} />, {
      context: { availableCountries: [] },
    });

    expect(screen.getByRole("status").textContent).toBe(
      "Todavía no hay países disponibles."
    );
  });

  it("links to the contact URL when there is one", async () => {
    env.contactUrl = "mailto:monbo@example.org";
    await renderLanding(<LandingStart onStart={vi.fn()} />, { selectedCountry: "CO" });

    const link = screen.getByRole("link", { name: "¿Tu país no está? Escríbenos" });
    expect(link.getAttribute("href")).toBe("mailto:monbo@example.org");
    env.contactUrl = null;
  });

  it("hides the contact link without a contact URL", async () => {
    await renderLanding(<LandingStart onStart={vi.fn()} />, { selectedCountry: "CO" });

    expect(screen.queryByRole("link")).toBeNull();
  });

  it("speaks English", async () => {
    await renderLanding(<LandingStart onStart={vi.fn()} />, {
      locale: "en",
      selectedCountry: "CR",
    });

    expect(screen.getByRole("button", { name: "Start in Costa Rica" })).toBeTruthy();
  });

  describe("country explanation", () => {
    const original = Element.prototype.scrollIntoView;
    const scrollIntoView = vi.fn();
    beforeEach(() => {
      scrollIntoView.mockClear();
      Element.prototype.scrollIntoView = scrollIntoView;
    });
    afterEach(() => {
      Element.prototype.scrollIntoView = original;
    });

    const open = (options: Parameters<typeof renderLanding>[1] = {}) =>
      renderLanding(<LandingStart onStart={vi.fn()} />, {
        ...options,
        context: { countryPromptOpen: true, ...options.context },
      });

    it("explains that the country comes first, with one button and no countries", async () => {
      await open();

      const modal = within(await screen.findByRole("dialog"));
      expect(modal.getByText("Primero elige el país de producción")).toBeTruthy();
      expect(
        modal.getByText(/Elígelo en «¿Dónde produces\?», en esta página\./)
      ).toBeTruthy();
      expect(
        modal.getAllByRole("button").filter((b) => b.textContent === "Entendido")
      ).toHaveLength(1);
      for (const country of ["Colombia", "Costa Rica", "Ecuador"]) {
        expect(modal.queryByText(country)).toBeNull();
      }
    });

    it("speaks English", async () => {
      await open({ locale: "en" });

      const modal = within(await screen.findByRole("dialog"));
      expect(modal.getByText("Choose your country of production first")).toBeTruthy();
      expect(modal.getByRole("button", { name: "Got it" })).toBeTruthy();
    });

    it("is not shown over a chosen country", async () => {
      await open({ selectedCountry: "CO" });

      expect(dialog()).toBeNull();
    });

    it.each([
      ["Entendido", () => fireEvent.click(screen.getByRole("button", { name: "Entendido" }))],
      ["Escape", () => fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" })],
    ])("closes with %s, shows the bar and focuses the first pill", async (_name, close) => {
      await open();
      await screen.findByRole("dialog");

      close();

      await waitFor(() => expect(dialog()).toBeNull());
      await waitFor(() => expect(scrollIntoView).toHaveBeenCalledTimes(1));
      expect(scrollIntoView.mock.contexts[0]).toBe(
        screen.getByRole("group", { name: "¿Dónde produces?" }).parentElement
      );
      expect(document.activeElement).toBe(pill("Colombia"));
    });

    it("closes without countries and without an error", async () => {
      await open({ context: { availableCountries: [] } });
      await screen.findByRole("dialog");

      fireEvent.click(screen.getByRole("button", { name: "Entendido" }));

      await waitFor(() => expect(dialog()).toBeNull());
      await waitFor(() => expect(scrollIntoView).toHaveBeenCalledTimes(1));
    });
  });
});

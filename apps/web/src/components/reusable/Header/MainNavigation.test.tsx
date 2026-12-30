import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
  type BoundFunctions,
  type queries,
} from "@testing-library/react";
import { ThemeProvider } from "@mui/material/styles";
import { I18nextProvider } from "react-i18next";
import { afterEach, describe, expect, it, vi } from "vitest";
import theme from "@/config/theme";
import { AdminSessionContext } from "@/context/AdminSessionContext";
import { DataContext, type DataContextValue } from "@/context/DataContext";
import { makeMapResults, makeValidationResults } from "@/test/factories";
import { createTestI18n, type TestLocale } from "@/test/i18n";
import { navigationMock, router, setPathname } from "@/test/navigation";
import { stubViewportWidth } from "@/test/viewport";
import { makeDataContext } from "@/test/renderWithData";
import { MainNavigation } from "./MainNavigation";

// A plain anchor that passes its props, so a click's return value tells whether the
// handler prevented the navigation.
vi.mock("next/link", () => ({
  default: ({
    href,
    children,
    prefetch: _prefetch,
    ...props
  }: {
    href: string;
    children: React.ReactNode;
    prefetch?: boolean;
  }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

const renderNavigation = async (
  locale: TestLocale = "es",
  context: DataContextValue = makeDataContext()
) => {
  const i18n = await createTestI18n(locale);
  render(
    <ThemeProvider theme={theme}>
      <I18nextProvider i18n={i18n}>
        <DataContext.Provider value={context}>
          <MainNavigation />
        </DataContext.Provider>
      </I18nextProvider>
    </ThemeProvider>
  );
};

// Below 900 px the bar hides; jsdom applies no media query, so the links count as
// hidden for the accessibility tree.
const navigation = () => within(screen.getByRole("navigation", { hidden: true }));
const link = (name: string) => navigation().getByRole("link", { name, hidden: true });
const hrefOf = (name: string) => link(name).getAttribute("href");
const currentOf = (name: string) => link(name).getAttribute("aria-current");

describe("MainNavigation", () => {
  it("shows a link at full opacity while it has the keyboard focus, as under the pointer", async () => {
    setPathname("/");
    await renderNavigation("es");
    const other = link("Metodología");

    expect(getComputedStyle(other).opacity).toBe("0.75");
    const focusRules = Array.from(document.styleSheets)
      .flatMap((sheet) => Array.from(sheet.cssRules))
      .filter(
        (rule): rule is CSSStyleRule =>
          rule instanceof CSSStyleRule &&
          rule.selectorText.includes(":focus-visible") &&
          Array.from(other.classList).some((name) => rule.selectorText.includes(`.${name}`))
      );
    expect(focusRules.length).toBeGreaterThan(0);
    for (const rule of focusRules) expect(rule.style.opacity).toBe("1");
  });

  it("links home, the analysis and the methodology in Spanish", async () => {
    setPathname("/");
    await renderNavigation("es");

    expect(hrefOf("Inicio")).toBe("/");
    expect(hrefOf("Análisis")).toBe("/polygons-validation/upload-data");
    expect(hrefOf("Metodología")).toBe("/documentation");
  });

  it("keeps the English prefix", async () => {
    setPathname("/en");
    await renderNavigation("en");

    expect(hrefOf("Home")).toBe("/en");
    expect(hrefOf("Analysis")).toBe("/en/polygons-validation/upload-data");
    expect(hrefOf("Methodology")).toBe("/en/documentation");
  });

  it("resumes the validation once it has results", async () => {
    await renderNavigation(
      "es",
      makeDataContext({ polygonsValidationResults: makeValidationResults({}) })
    );

    expect(hrefOf("Análisis")).toBe("/polygons-validation");
  });

  it("resumes the analysis once it has results", async () => {
    setPathname("/documentation");
    await renderNavigation(
      "es",
      makeDataContext({
        polygonsValidationResults: makeValidationResults({}),
        territorialAnalysisResults: [makeMapResults(1, {})],
      })
    );

    expect(hrefOf("Análisis")).toBe("/territorial-analysis");
  });

  it("goes back to the report once the user was on it", async () => {
    setPathname("/documentation");
    await renderNavigation(
      "es",
      makeDataContext({
        territorialAnalysisResults: [makeMapResults(1, {})],
        lastFlowPath: "/report-generation",
      })
    );

    expect(hrefOf("Análisis")).toBe("/report-generation");
  });

  it("ignores a remembered report without analysis results", async () => {
    setPathname("/documentation");
    await renderNavigation("es", makeDataContext({ lastFlowPath: "/report-generation" }));

    expect(hrefOf("Análisis")).toBe("/polygons-validation/upload-data");
  });

  it.each([
    ["/", "Inicio"],
    ["/polygons-validation", "Análisis"],
    ["/territorial-analysis/upload-data", "Análisis"],
    ["/report-generation/preview", "Análisis"],
    ["/documentation", "Metodología"],
  ])("marks the current section on %s", async (pathname, current) => {
    setPathname(pathname);
    await renderNavigation("es");

    for (const name of ["Inicio", "Análisis", "Metodología"]) {
      expect(currentOf(name)).toBe(name === current ? "page" : null);
    }
  });

  it("marks the methodology on the English page", async () => {
    setPathname("/en/documentation");
    await renderNavigation("en");

    expect(currentOf("Methodology")).toBe("page");
  });

  it.each(["/en/admin/layers", "/en/admin"])(
    "shows Back to home and the methodology on the admin page %s",
    async (pathname) => {
      setPathname(pathname);
      await renderNavigation("en");

      expect(
        navigation()
          .getAllByRole("link", { hidden: true })
          .map((item) => [item.textContent, item.getAttribute("href")])
      ).toEqual([
        ["Back to home", "/en"],
        ["Methodology", "/en/documentation"],
      ]);
      expect(currentOf("Back to home")).toBeNull();
      expect(currentOf("Methodology")).toBeNull();
    }
  );

  it("takes the Spanish admin's Back to home to the start page", async () => {
    setPathname("/admin");
    await renderNavigation("es");

    expect(hrefOf("Volver al inicio")).toBe("/");
  });

  it.each(["/", "/documentation"])(
    "keeps Home, Analysis and Methodology, without Back to home, on %s",
    async (pathname) => {
      setPathname(pathname);
      await renderNavigation("es");

      expect(
        navigation()
          .getAllByRole("link", { hidden: true })
          .map((item) => item.textContent)
      ).toEqual(["Inicio", "Análisis", "Metodología"]);
    }
  );

  it("lists the links in the narrow-screen menu", async () => {
    setPathname("/");
    await renderNavigation("es");

    fireEvent.click(
      screen.getByRole("button", { name: "Abrir el menú de navegación", hidden: true })
    );

    const menu = within(await screen.findByRole("menu"));
    expect(menu.getAllByRole("menuitem").map((item) => item.textContent)).toEqual([
      "Inicio",
      "Análisis",
      "Metodología",
    ]);
  });

  it("holds the admin's country, sections and log out in the narrow-screen menu", async () => {
    setPathname("/es/admin/categories");
    const i18n = await createTestI18n("es");
    const logout = vi.fn();
    render(
      <ThemeProvider theme={theme}>
        <I18nextProvider i18n={i18n}>
          <AdminSessionContext.Provider
            value={{
              session: { token: "t", expiresAt: "2099-01-01T00:00:00Z", country: "CO" },
              ready: true,
              login: vi.fn(),
              logout,
              withToken: vi.fn(),
            }}
          >
            <DataContext.Provider value={makeDataContext()}>
              <MainNavigation />
            </DataContext.Provider>
          </AdminSessionContext.Provider>
        </I18nextProvider>
      </ThemeProvider>
    );

    fireEvent.click(
      screen.getByRole("button", { name: "Abrir el menú de navegación", hidden: true })
    );

    const menu = within(await screen.findByRole("menu"));
    expect(menu.getByText("Colombia")).toBeTruthy();
    expect(menu.getAllByRole("menuitem").map((item) => item.textContent)).toEqual([
      "Capas",
      "Categorías",
      "Informes",
      "Uso",
      "Volver al inicio",
      "Metodología",
      "Cerrar sesión",
    ]);
    expect(
      menu.getByRole("menuitem", { name: "Categorías" }).getAttribute("aria-current")
    ).toBe("page");

    fireEvent.click(menu.getByRole("menuitem", { name: "Cerrar sesión" }));
    expect(logout).toHaveBeenCalledOnce();
    expect(router.replace).toHaveBeenCalledWith("/admin");
  });

  describe("languages in the menu", () => {
    afterEach(() => vi.unstubAllGlobals());

    const openMenu = async () => {
      fireEvent.click(
        screen.getByRole("button", { name: "Abrir el menú de navegación", hidden: true })
      );
      return within(await screen.findByRole("menu"));
    };
    const items = (menu: BoundFunctions<typeof queries>) =>
      menu.getAllByRole("menuitem").map((item) => item.textContent);

    it("lists the languages after the links on a phone, and switches from the menu", async () => {
      stubViewportWidth(375);
      setPathname("/");
      await renderNavigation("es");

      const menu = await openMenu();

      expect(items(menu)).toEqual([
        "Inicio",
        "Análisis",
        "Metodología",
        "Español",
        "English",
      ]);
      expect(menu.getByText("Idioma")).toBeTruthy();
      expect(
        menu.getByRole("menuitem", { name: "Español" }).classList.contains("Mui-selected")
      ).toBe(true);
      expect(menu.getByRole("menuitem", { name: "English" }).getAttribute("lang")).toBe("en");

      fireEvent.click(menu.getByRole("menuitem", { name: "English" }));

      expect(router.push).toHaveBeenCalledWith("/en?");
      await waitFor(() => expect(screen.queryByRole("menu")).toBeNull());
    });

    it("keeps the links when the search params suspend, as in a prerendered page", async () => {
      stubViewportWidth(375);
      setPathname("/");
      const suspended = vi.spyOn(navigationMock, "useSearchParams").mockImplementation(() => {
        throw new Promise(() => {});
      });
      await renderNavigation("es");

      const menu = await openMenu();

      expect(items(menu)).toEqual(["Inicio", "Análisis", "Metodología"]);
      suspended.mockRestore();
    });

    it("lists only the links on a tablet", async () => {
      stubViewportWidth(768);
      setPathname("/");
      await renderNavigation("es");

      const menu = await openMenu();

      expect(items(menu)).toEqual(["Inicio", "Análisis", "Metodología"]);
    });

    it("lists the admin's sections and Log out before the languages on a phone", async () => {
      stubViewportWidth(375);
      setPathname("/es/admin/categories");
      const i18n = await createTestI18n("es");
      render(
        <ThemeProvider theme={theme}>
          <I18nextProvider i18n={i18n}>
            <AdminSessionContext.Provider
              value={{
                session: { token: "t", expiresAt: "2099-01-01T00:00:00Z", country: "CO" },
                ready: true,
                login: vi.fn(),
                logout: vi.fn(),
                withToken: vi.fn(),
              }}
            >
              <DataContext.Provider value={makeDataContext()}>
                <MainNavigation />
              </DataContext.Provider>
            </AdminSessionContext.Provider>
          </I18nextProvider>
        </ThemeProvider>
      );

      const menu = await openMenu();

      expect(items(menu)).toEqual([
        "Capas",
        "Categorías",
        "Informes",
        "Uso",
        "Volver al inicio",
        "Metodología",
        "Cerrar sesión",
        "Español",
        "English",
      ]);
    });
  });

  describe("Analysis without a country", () => {
    const withoutCountry = (overrides: Partial<DataContextValue> = {}) =>
      makeDataContext({ countryHydrated: true, selectedCountry: null, ...overrides });
    const analysis = (pathname: string) => (pathname === "/en" ? "Analysis" : "Análisis");
    const localeOf = (pathname: string) => (pathname === "/en" ? "en" : "es");

    it.each(["/", "/en"])(
      "opens the country explanation instead of navigating, from the bar on %s",
      async (pathname) => {
        setPathname(pathname);
        const setCountryPrompt = vi.fn();
        await renderNavigation(localeOf(pathname), withoutCountry({ setCountryPrompt }));

        const notPrevented = fireEvent.click(link(analysis(pathname)));

        expect(notPrevented).toBe(false);
        expect(setCountryPrompt).toHaveBeenCalledExactlyOnceWith({
          type: "navigate",
          path: "/polygons-validation/upload-data",
        });
      }
    );

    it("keeps the href of the link", async () => {
      setPathname("/en");
      await renderNavigation("en", withoutCountry());

      expect(hrefOf("Analysis")).toBe("/en/polygons-validation/upload-data");
    });

    it.each(["/", "/en"])(
      "opens the explanation from the narrow-screen menu on %s, which closes",
      async (pathname) => {
        setPathname(pathname);
        const setCountryPrompt = vi.fn();
        await renderNavigation(localeOf(pathname), withoutCountry({ setCountryPrompt }));
        fireEvent.click(screen.getByRole("button", { name: /menu|menú/i, hidden: true }));
        const item = within(await screen.findByRole("menu")).getByRole("menuitem", {
          name: analysis(pathname),
        });

        const notPrevented = fireEvent.click(item);

        expect(notPrevented).toBe(false);
        expect(setCountryPrompt).toHaveBeenCalledExactlyOnceWith({
          type: "navigate",
          path: "/polygons-validation/upload-data",
        });
        await waitFor(() => expect(screen.queryByRole("menu")).toBeNull());
      }
    );

    it.each([
      ["with a country", "/", { selectedCountry: "CO" }],
      ["on the methodology", "/documentation", {}],
      ["before the stored country is read", "/", { countryHydrated: false }],
    ])("lets the click through %s", async (_name, pathname, overrides) => {
      setPathname(pathname);
      const setCountryPrompt = vi.fn();
      await renderNavigation(
        "es",
        withoutCountry({ ...overrides, setCountryPrompt } as Partial<DataContextValue>)
      );

      const notPrevented = fireEvent.click(link("Análisis"));

      expect(notPrevented).toBe(true);
      expect(setCountryPrompt).not.toHaveBeenCalled();
    });

    it.each(["ctrlKey", "metaKey", "shiftKey", "altKey"])(
      "lets a click with %s through",
      async (modifier) => {
        setPathname("/");
        const setCountryPrompt = vi.fn();
        await renderNavigation("es", withoutCountry({ setCountryPrompt }));

        const notPrevented = fireEvent.click(link("Análisis"), { [modifier]: true });

        expect(notPrevented).toBe(true);
        expect(setCountryPrompt).not.toHaveBeenCalled();
      }
    );

    it.each(["Inicio", "Metodología"])("never intercepts %s", async (name) => {
      setPathname("/");
      const setCountryPrompt = vi.fn();
      await renderNavigation("es", withoutCountry({ setCountryPrompt }));

      const notPrevented = fireEvent.click(link(name));

      expect(notPrevented).toBe(true);
      expect(setCountryPrompt).not.toHaveBeenCalled();
    });
  });
});

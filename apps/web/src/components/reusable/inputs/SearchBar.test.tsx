import { act, fireEvent, render, screen } from "@testing-library/react";
import { I18nextProvider } from "react-i18next";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createTestI18n, type TestLocale } from "@/test/i18n";
import { router, setPathname, setSearchParams } from "@/test/navigation";
import { SearchBar } from "./SearchBar";

const renderSearch = async (locale: TestLocale, ariaLabel?: string) => {
  setSearchParams({ search: "Ana" });
  const i18n = await createTestI18n(locale);
  render(
    <I18nextProvider i18n={i18n}>
      <SearchBar placeholder="Buscar polígono o productor" ariaLabel={ariaLabel} />
    </I18nextProvider>
  );
};

describe("SearchBar", () => {
  it.each([
    ["es", "Borrar la búsqueda"],
    ["en", "Clear the search"],
  ] as const)("names its clear button in %s", async (locale, label) => {
    await renderSearch(locale);
    expect(screen.getByRole("button", { name: label })).toBeTruthy();
  });

  it("empties the field from its clear button", async () => {
    await renderSearch("es");
    fireEvent.click(screen.getByRole("button", { name: "Borrar la búsqueda" }));
    expect((screen.getByPlaceholderText("Buscar polígono o productor") as HTMLInputElement).value).toBe(
      ""
    );
  });

  it("names its field after the placeholder", async () => {
    await renderSearch("es");
    expect(screen.getByRole("textbox", { name: "Buscar polígono o productor" })).toBeTruthy();
  });

  it("names its field after an explicit label", async () => {
    await renderSearch("es", "Buscar fincas");
    expect(screen.getByRole("textbox", { name: "Buscar fincas" })).toBeTruthy();
  });
});

describe("SearchBar URL updates", () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  const setup = async (initial: Record<string, string>) => {
    setPathname("/territorial-analysis");
    setSearchParams(initial);
    const i18n = await createTestI18n("es");
    const replaceState = vi.spyOn(window.history, "replaceState").mockImplementation(() => {});
    vi.useFakeTimers();
    const tree = () => (
      <I18nextProvider i18n={i18n}>
        <SearchBar placeholder="Buscar polígono o productor" />
      </I18nextProvider>
    );
    const view = render(tree());
    const field = () => screen.getByPlaceholderText("Buscar polígono o productor") as HTMLInputElement;
    return { replaceState, field, rerender: () => view.rerender(tree()) };
  };

  it("writes the typed term to the address bar after 300 ms, without the router", async () => {
    const { replaceState, field } = await setup({});
    fireEvent.change(field(), { target: { value: "Ana" } });
    expect(replaceState).not.toHaveBeenCalled();
    act(() => {
      vi.advanceTimersByTime(300);
    });
    expect(replaceState).toHaveBeenCalledWith(null, "", "/territorial-analysis?search=Ana");
    expect(router.replace).not.toHaveBeenCalled();
  });

  it("does not write a term that was typed before clearing", async () => {
    const { replaceState, field } = await setup({});
    fireEvent.change(field(), { target: { value: "Bo" } });
    fireEvent.click(screen.getByRole("button", { name: "Borrar la búsqueda" }));
    act(() => {
      vi.advanceTimersByTime(500);
    });
    const urls = replaceState.mock.calls.map((call) => String(call[2]));
    expect(urls.some((url) => url.includes("search=Bo"))).toBe(false);
    expect(urls).toContain("/territorial-analysis");
  });

  it("keeps what the user typed when an older term comes back from the URL", async () => {
    const { field, rerender } = await setup({});
    fireEvent.change(field(), { target: { value: "An" } });
    act(() => {
      vi.advanceTimersByTime(300);
    });
    fireEvent.change(field(), { target: { value: "Ana" } });
    setSearchParams({ search: "An" });
    rerender();
    expect(field().value).toBe("Ana");
  });

  it("shows a term that changed from outside", async () => {
    const { field, rerender } = await setup({ search: "Ana" });
    setSearchParams({ search: "Zoe" });
    rerender();
    expect(field().value).toBe("Zoe");
  });
});

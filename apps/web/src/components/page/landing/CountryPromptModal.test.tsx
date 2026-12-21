import { useContext } from "react";
import { act, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { saveAs } from "file-saver";
import { DataContext, type CountryPromptResume } from "@/context/DataContext";
import type { UploadField } from "@/interfaces/UploadField";
import defaultFields from "@/test/fixtures/defaultUploadFields.json";
import { router } from "@/test/navigation";
import { renderLanding } from "@/test/renderLanding";
import { LandingStart } from "./LandingStart";

vi.mock("file-saver", () => ({ saveAs: vi.fn() }));

const fields = defaultFields as UploadField[];
const navigate: CountryPromptResume = {
  type: "navigate",
  path: "/territorial-analysis/upload-data",
};
const download: CountryPromptResume = { type: "download", file: "template" };

// The bar behind the dialog shows the same pills: query inside the dialog.
const modal = () => within(screen.getByRole("dialog"));
const pill = (name: string) => modal().getByRole("button", { name });
const pressed = () =>
  modal()
    .queryAllByRole("button", { pressed: true })
    .map((button) => button.textContent);

// Long enough for a file that should not be saved to have been, if it were going to.
const settle = () => act(() => new Promise((resolve) => setTimeout(resolve, 100)));

const Controls = () => {
  const { setCountryPrompt, setSelectedCountry } = useContext(DataContext);
  return (
    <>
      <button onClick={() => setCountryPrompt(navigate)}>reopen</button>
      <button onClick={() => setSelectedCountry("EC")}>switch to EC</button>
    </>
  );
};

const open = (
  resume: CountryPromptResume = navigate,
  options: Parameters<typeof renderLanding>[1] = {}
) =>
  renderLanding(
    <>
      <LandingStart onStart={vi.fn()} />
      <Controls />
    </>,
    { ...options, context: { countryPrompt: resume, ...options.context } }
  );

describe("CountryPromptModal", () => {
  beforeEach(() => vi.clearAllMocks());
  afterEach(() => {
    Reflect.deleteProperty(Element.prototype, "scrollIntoView");
  });

  it("lists the countries with none marked, and cannot continue", async () => {
    await open();

    await screen.findByRole("dialog");
    expect(
      within(modal().getByRole("group", { name: "¿Dónde produces?" }))
        .getAllByRole("button")
        .map((button) => button.textContent)
    ).toEqual(["Colombia", "Costa Rica", "Ecuador"]);
    expect(pressed()).toEqual([]);
    expect((modal().getByRole("button", { name: "Continuar" }) as HTMLButtonElement).disabled).toBe(true);
    expect(modal().queryByRole("button", { name: "Entendido" })).toBeNull();
  });

  it("marks one country at a time and names it in the button", async () => {
    await open();
    await screen.findByRole("dialog");

    fireEvent.click(pill("Ecuador"));

    expect(pressed()).toEqual(["Ecuador"]);
    const continueIn = modal().getByRole("button", { name: "Continuar en Ecuador" });
    expect((continueIn as HTMLButtonElement).disabled).toBe(false);

    fireEvent.click(pill("Costa Rica"));

    expect(pressed()).toEqual(["Costa Rica"]);
    expect(modal().getByRole("button", { name: "Continuar en Costa Rica" })).toBeTruthy();
  });

  it("choosing a pill only marks it", async () => {
    await open();
    await screen.findByRole("dialog");

    fireEvent.click(pill("Ecuador"));

    expect(screen.getByRole("dialog")).toBeTruthy();
    expect(router.push).not.toHaveBeenCalled();
  });

  it("sets the country and opens the page that was asked for", async () => {
    await open();
    await screen.findByRole("dialog");
    fireEvent.click(pill("Ecuador"));

    fireEvent.click(modal().getByRole("button", { name: "Continuar en Ecuador" }));

    expect(router.push).toHaveBeenCalledExactlyOnceWith("/territorial-analysis/upload-data");
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(screen.getByRole("button", { name: "Empezar en Ecuador" })).toBeTruthy();
  });

  it("keeps the English prefix on the page it opens", async () => {
    await open(navigate, { locale: "en" });
    await screen.findByRole("dialog");
    expect(screen.getByText("Choose your country of production first")).toBeTruthy();
    fireEvent.click(pill("Ecuador"));

    fireEvent.click(modal().getByRole("button", { name: "Continue in Ecuador" }));

    expect(router.push).toHaveBeenCalledExactlyOnceWith("/en/territorial-analysis/upload-data");
  });

  it.each([
    ["Cancelar", () => fireEvent.click(modal().getByRole("button", { name: "Cancelar" }))],
    ["the close button", () => fireEvent.click(modal().getByRole("button", { name: "Cerrar" }))],
    ["Escape", () => fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" })],
  ])("closes with %s without choosing or moving", async (_name, close) => {
    const scrollIntoView = vi.fn();
    Element.prototype.scrollIntoView = scrollIntoView;
    await open();
    await screen.findByRole("dialog");
    fireEvent.click(pill("Ecuador"));

    close();

    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(router.push).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: /^Empezar/ }).textContent).not.toContain("Ecuador");
    expect(document.activeElement?.closest("button[aria-pressed]")).toBeNull();
    expect(scrollIntoView).not.toHaveBeenCalled();
  });

  it("reopens with nothing marked", async () => {
    await open();
    await screen.findByRole("dialog");
    fireEvent.click(pill("Ecuador"));
    fireEvent.click(modal().getByRole("button", { name: "Cancelar" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());

    fireEvent.click(screen.getByRole("button", { name: "reopen" }));

    await screen.findByRole("dialog");
    expect(pressed()).toEqual([]);
  });

  it("shows placeholders and cannot continue while the countries load", async () => {
    await open(navigate, { context: { availableCountries: [], availableCountriesLoaded: false } });

    await screen.findByRole("dialog");
    expect(modal().getByRole("group", { name: "¿Dónde produces?" }).getAttribute("aria-busy")).toBe("true");
    expect(modal().queryAllByRole("button", { pressed: false })).toHaveLength(0);
    expect((modal().getByRole("button", { name: "Continuar" }) as HTMLButtonElement).disabled).toBe(true);
  });

  it("says the list failed to load", async () => {
    await open(navigate, {
      context: { availableCountries: [], availableCountriesLoaded: false, availableCountriesError: true },
    });

    await screen.findByRole("dialog");
    expect(modal().getByRole("status")).toBeTruthy();
    expect((modal().getByRole("button", { name: "Continuar" }) as HTMLButtonElement).disabled).toBe(true);
  });

  it("says there are no countries", async () => {
    await open(navigate, { context: { availableCountries: [] } });

    await screen.findByRole("dialog");
    expect(modal().getByRole("status").textContent).toBe("Todavía no hay países disponibles.");
  });

  describe("resuming a download", () => {
    const chooseColombia = async (view: Awaited<ReturnType<typeof open>>) => {
      await screen.findByRole("dialog");
      fireEvent.click(pill("Colombia"));
      fireEvent.click(modal().getByRole("button", { name: "Continuar en Colombia" }));
      await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
      return view;
    };

    it("saves the template once, only after the country's fields arrive", async () => {
      const view = await chooseColombia(await open(download));
      expect(saveAs).not.toHaveBeenCalled();
      expect(router.push).not.toHaveBeenCalled();

      view.setUploadFields(fields);

      await waitFor(() => expect(saveAs).toHaveBeenCalledTimes(1));
      expect(vi.mocked(saveAs).mock.calls[0][1]).toBe("m1-upload-file-template-co-es.xlsx");

      view.setUploadFields([...fields]);
      await settle();
      expect(saveAs).toHaveBeenCalledTimes(1);
    });

    it("saves nothing when the fields fail", async () => {
      const view = await chooseColombia(await open(download));

      view.setUploadFields(null, true);
      await settle();

      expect(saveAs).not.toHaveBeenCalled();
    });

    it("saves nothing when the country changes before the fields arrive", async () => {
      const view = await chooseColombia(await open(download));

      fireEvent.click(screen.getByRole("button", { name: "switch to EC" }));
      view.setUploadFields(fields);
      await settle();

      expect(saveAs).not.toHaveBeenCalled();
    });
  });
});

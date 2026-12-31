import { useContext } from "react";
import { fireEvent, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { saveAs } from "file-saver";
import { DataContext, type DataContextValue } from "@/context/DataContext";
import { renderLanding } from "@/test/renderLanding";
import { CountryFileDownloadButton } from "./CountryFileDownloadButton";

vi.mock("file-saver", () => ({ saveAs: vi.fn() }));

const button = () => screen.getByRole("button", { name: "Plantilla" });
const renderButton = (
  context: Partial<DataContextValue>,
  props: Partial<React.ComponentProps<typeof CountryFileDownloadButton>> = {}
) =>
  renderLanding(
    <CountryFileDownloadButton file="template" label="Plantilla" {...props} />,
    { selectedCountry: "CO", context }
  );

describe("CountryFileDownloadButton", () => {
  beforeEach(() => vi.clearAllMocks());

  it("is disabled while the fields load", async () => {
    await renderButton({});

    expect((button() as HTMLButtonElement).disabled).toBe(true);
    expect(button().getAttribute("aria-busy")).toBe("true");
    expect(screen.queryByRole("status")).toBeNull();
  });

  it("is disabled with a message naming the country when the fields failed", async () => {
    await renderButton({ uploadFieldsError: true });

    expect((button() as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByRole("status").textContent).toBe(
      "No pudimos cargar los campos de Colombia. Recarga la página para descargar la plantilla."
    );
    fireEvent.click(button());
    expect(saveAs).not.toHaveBeenCalled();
  });

  it.each(["template", "exampleGeo"] as const)(
    "is disabled without a country and a click neither asks for one nor saves the %s",
    async (file) => {
      const Probe = () => (
        <output>{JSON.stringify(useContext(DataContext).countryPrompt)}</output>
      );
      await renderLanding(
        <>
          <CountryFileDownloadButton file={file} label="Plantilla" />
          <Probe />
        </>
      );

      expect((button() as HTMLButtonElement).disabled).toBe(true);
      fireEvent.click(button());

      expect(screen.getByRole("status").textContent).toBe("null");
      expect(saveAs).not.toHaveBeenCalled();
    }
  );
});

import { useContext } from "react";
import { fireEvent, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { saveAs } from "file-saver";
import defaultFields from "@/test/fixtures/defaultUploadFields.json";
import type { UploadField } from "@/interfaces/UploadField";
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
    "is enabled without a country and a click asks for one to resume the %s download",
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
      expect(screen.getByRole("status").textContent).toBe("null");

      expect((button() as HTMLButtonElement).disabled).toBe(false);
      expect(button().getAttribute("aria-busy")).toBe("false");
      fireEvent.click(button());

      expect(screen.getByRole("status").textContent).toBe(
        JSON.stringify({ type: "download", file })
      );
      expect(saveAs).not.toHaveBeenCalled();
    }
  );

  it("saves the template once when ready", async () => {
    await renderButton({ uploadFields: defaultFields as UploadField[] });

    fireEvent.click(button());

    await waitFor(() => expect(saveAs).toHaveBeenCalledTimes(1));
    expect(vi.mocked(saveAs).mock.calls[0][1]).toBe(
      "m1-upload-file-template-co-es.xlsx"
    );
  });

  it("saves an example under the country's name", async () => {
    await renderButton(
      { uploadFields: defaultFields as UploadField[] },
      { file: "example" }
    );

    fireEvent.click(button());

    await waitFor(() => expect(saveAs).toHaveBeenCalledTimes(1));
    expect(vi.mocked(saveAs).mock.calls[0][1]).toBe(
      "ejemplo-parcelas-con-coordenadas-co.xlsx"
    );
  });

  it("shows no message when the fields failed and the page says it once", async () => {
    await renderButton({ uploadFieldsError: true }, { hideUnavailable: true });

    expect((button() as HTMLButtonElement).disabled).toBe(true);
    expect(screen.queryByRole("status")).toBeNull();
  });
});

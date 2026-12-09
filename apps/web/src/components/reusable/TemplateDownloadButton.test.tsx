import { fireEvent, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { saveAs } from "file-saver";
import defaultFields from "@/test/fixtures/defaultUploadFields.json";
import type { UploadField } from "@/interfaces/UploadField";
import type { DataContextValue } from "@/context/DataContext";
import { renderLanding } from "@/test/renderLanding";
import { TemplateDownloadButton } from "./TemplateDownloadButton";

vi.mock("file-saver", () => ({ saveAs: vi.fn() }));

const button = () => screen.getByRole("button", { name: "Plantilla" });
const renderButton = (context: Partial<DataContextValue>) =>
  renderLanding(<TemplateDownloadButton variant="coordinates" label="Plantilla" />, {
    selectedCountry: "CO",
    context,
  });

describe("TemplateDownloadButton", () => {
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

  it("saves the template once when ready", async () => {
    await renderButton({ uploadFields: defaultFields as UploadField[] });

    fireEvent.click(button());

    await waitFor(() => expect(saveAs).toHaveBeenCalledTimes(1));
    expect(vi.mocked(saveAs).mock.calls[0][1]).toBe(
      "m1-upload-file-template-co-es.xlsx"
    );
  });
});

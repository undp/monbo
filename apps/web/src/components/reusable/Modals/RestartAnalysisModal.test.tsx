import { render, screen } from "@testing-library/react";
import { I18nextProvider } from "react-i18next";
import { describe, expect, it, vi } from "vitest";
import { createTestI18n } from "@/test/i18n";
import { RestartAnalysisModal } from "./RestartAnalysisModal";

describe("RestartAnalysisModal", () => {
  it("answers the destructive choice in the error colour, next to an outlined cancel", async () => {
    const i18n = await createTestI18n("es");
    render(
      <I18nextProvider i18n={i18n}>
        <RestartAnalysisModal pendingCountry="CR" onConfirm={vi.fn()} onCancel={vi.fn()} />
      </I18nextProvider>
    );

    const confirm = screen.getByRole("button", { name: "Empezar de nuevo" });
    expect(confirm.className).toContain("MuiButton-containedError");
    expect(confirm.className).not.toContain("MuiButton-containedPrimary");
    expect(screen.getByRole("button", { name: "Cancelar" }).className).toContain(
      "MuiButton-outlined"
    );
  });
});

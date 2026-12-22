import { render, screen } from "@testing-library/react";
import { I18nextProvider } from "react-i18next";
import { describe, expect, it } from "vitest";
import { DataContext } from "@/context/DataContext";
import { createTestI18n } from "@/test/i18n";
import { makeDataContext } from "@/test/renderWithData";
import { makeValidationResults } from "@/test/factories";
import { rulesOf } from "@/test/injectedRules";
import { setPathname } from "@/test/navigation";
import { FlowStepper } from "./FlowStepper";

describe("FlowStepper", () => {
  it("keeps the names of the stages the phone layout hides", async () => {
    setPathname("/territorial-analysis/upload-data");
    const i18n = await createTestI18n("es");
    render(
      <I18nextProvider i18n={i18n}>
        <DataContext.Provider
          value={makeDataContext({
            selectedCountry: "CO",
            polygonsValidationResults: makeValidationResults({}),
          })}
        >
          <FlowStepper />
        </DataContext.Provider>
      </I18nextProvider>
    );

    const done = screen.getByRole("button", { name: /Validación/ });
    expect(done.textContent).toContain("Completada");
    expect(done.getAttribute("aria-current")).toBeNull();
    expect(screen.getByText("Análisis territorial")).toBeTruthy();
    expect(
      screen.getByRole("navigation").querySelector('[aria-current="step"]')?.textContent
    ).toContain("Análisis territorial");
    const hiddenRules = rulesOf(screen.getByText("Validación").parentElement as Element);
    expect(hiddenRules).toContain("max-width:599.95px");
    expect(hiddenRules).toContain("clip:rect(0 0 0 0)");
    expect(rulesOf(screen.getByText("Análisis territorial").parentElement as Element)).not.toContain(
      "clip:rect"
    );
  });
});

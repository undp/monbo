import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { DataContext } from "@/context/DataContext";
import { router } from "@/test/navigation";
import { makeDataContext } from "@/test/renderWithData";
import { AnalysisOutdatedGuard } from "./AnalysisOutdatedGuard";

const renderGuard = (analysisOutdated: boolean, locale: string) =>
  render(
    <DataContext.Provider value={makeDataContext({ analysisOutdated })}>
      <AnalysisOutdatedGuard locale={locale}>
        <p>report</p>
      </AnalysisOutdatedGuard>
    </DataContext.Provider>
  );

describe("AnalysisOutdatedGuard", () => {
  it("sends an outdated analysis to the layers page in English", () => {
    renderGuard(true, "en");

    expect(router.replace).toHaveBeenCalledWith("/en/territorial-analysis/layers");
    expect(screen.queryByText("report")).toBeNull();
  });

  it("sends an outdated analysis to the layers page in Spanish without a prefix", () => {
    renderGuard(true, "es");

    expect(router.replace).toHaveBeenCalledWith("/territorial-analysis/layers");
    expect(screen.queryByText("report")).toBeNull();
  });

  it("renders its children and stays put when the analysis is current", () => {
    renderGuard(false, "en");

    expect(router.replace).not.toHaveBeenCalled();
    expect(screen.getByText("report")).toBeTruthy();
  });
});

import { render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DataContext } from "@/context/DataContext";
import { setPathname } from "@/test/navigation";
import { makeDataContext } from "@/test/renderWithData";
import { FlowRouteEffects } from "./FlowRouteEffects";

describe("FlowRouteEffects", () => {
  const scrollTo = vi.fn();

  beforeEach(() => {
    vi.stubGlobal("scrollTo", scrollTo);
  });
  afterEach(() => {
    scrollTo.mockReset();
  });

  it("opens each flow page at its top and remembers it without its locale", () => {
    const context = makeDataContext();
    setPathname("/en/territorial-analysis/layers");
    const tree = () => (
      <DataContext.Provider value={context}>
        <FlowRouteEffects />
      </DataContext.Provider>
    );
    const { rerender } = render(tree());

    expect(context.setLastFlowPath).toHaveBeenLastCalledWith("/territorial-analysis/layers");
    expect(scrollTo).toHaveBeenLastCalledWith({ top: 0, left: 0 });

    setPathname("/en/report-generation");
    rerender(tree());

    expect(context.setLastFlowPath).toHaveBeenLastCalledWith("/report-generation");
    expect(context.setLastFlowPath).toHaveBeenCalledTimes(2);
    expect(scrollTo).toHaveBeenCalledTimes(2);
  });
});

import { describe, expect, it } from "vitest";
import { RequireCountry } from "@/components/reusable/RequireCountry";
import { RuntimeConfigBoundary } from "@/components/reusable/RuntimeConfigBoundary";
import { pathTo } from "@/test/elementTree";
import { FlowHeader } from "./FlowHeader";
import { FlowLayout } from "./FlowLayout";

const layout = () =>
  FlowLayout({ locale: "es", children: <p data-testid="page" /> });

describe("FlowLayout", () => {
  it("holds the page back until the country and the settings are known", async () => {
    const path = await pathTo(await layout(), (element) => element.type === "p");

    expect(path).toContain(RequireCountry);
    expect(path).toContain(RuntimeConfigBoundary);
  });

  it("renders the header before the country and the settings", async () => {
    const path = await pathTo(
      await layout(),
      (element) => element.type === FlowHeader
    );

    expect(path).not.toContain(RequireCountry);
    expect(path).not.toContain(RuntimeConfigBoundary);
  });
});

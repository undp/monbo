import { Children, type ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";
import { FlowLayout } from "@/components/page/flow/FlowLayout";
import { MethodologyDocument } from "@/components/page/documentation/MethodologyDocument";
import { RequireCountry } from "@/components/reusable/RequireCountry";
import { RuntimeConfigBoundary } from "@/components/reusable/RuntimeConfigBoundary";
import TranslationsProvider from "@/context/TranslationProvider";
import { elementsTo, findElement, pathTo } from "@/test/elementTree";
import MainLayout from "./layout";
import AdminLayout from "./admin/layout";
import DocumentationPage from "./documentation/page";
import PolygonsValidationLayout from "./polygons-validation/layout";
import ReportGenerationLayout from "./report-generation/layout";
import TerritorialAnalysisLayout from "./territorial-analysis/layout";

vi.mock("next/font/google", () => ({
  Roboto: () => ({ variable: "r" }),
  Plus_Jakarta_Sans: () => ({ variable: "p" }),
}));
vi.mock("next/navigation", async () => ({
  ...(await import("@/test/navigation")).navigationMock,
  notFound: () => {
    throw new Error("NEXT_NOT_FOUND");
  },
}));
vi.mock("@/utils/documentationContent", () => ({
  readDocumentation: async () => ({}),
}));

const params = Promise.resolve({ locale: "es" });
const page = <p data-testid="page" />;
const isPage = (element: { props: unknown }) =>
  (element.props as Record<string, unknown>)["data-testid"] === "page";

describe("layouts and the GET /config gate", () => {
  it("leaves the start page outside the gate: main holds the spacer and the page", async () => {
    const tree = await MainLayout({ children: page, params });

    const main = await findElement(tree, (element) => element.type === "main");
    const [, second] = Children.toArray((main?.props as { children: ReactNode }).children);
    expect(second).toMatchObject({ type: "p", props: { "data-testid": "page" } });
  });

  it.each([
    ["polygons-validation", PolygonsValidationLayout],
    ["territorial-analysis", TerritorialAnalysisLayout],
    ["report-generation", ReportGenerationLayout],
  ])("renders %s straight through FlowLayout, so its header is not gated", async (_, Layout) => {
    const tree = await Layout({ children: page, params });

    expect(tree.type).toBe(FlowLayout);
  });

  it("gates the methodology, and does not ask for a country", async () => {
    const path = await pathTo(
      await DocumentationPage({ params }),
      (element) => element.type === MethodologyDocument
    );

    expect(path).toContain(RuntimeConfigBoundary);
    expect(path).not.toContain(RequireCountry);
  });

  it("gates the admin, login included", async () => {
    const path = await pathTo(await AdminLayout({ children: page, params }), isPage);

    expect(path).toContain(RuntimeConfigBoundary);
  });

  // The gate brings a provider that loads only `common`: the page's own must sit
  // inside it, or every text outside `common` renders as a raw key.
  const innermostNamespaces = async (tree: ReactNode, match: Parameters<typeof elementsTo>[1]) => {
    const elements = await elementsTo(tree, match);
    const providers = (elements ?? []).filter((element) => element.type === TranslationsProvider);
    return (providers.at(-1)?.props as { namespaces: string[] }).namespaces;
  };

  it("keeps the admin texts in the provider closest to the page", async () => {
    const namespaces = await innermostNamespaces(
      await AdminLayout({ children: page, params }),
      isPage
    );

    expect(namespaces).toContain("admin");
  });

  it("keeps the methodology texts in the provider closest to the document", async () => {
    const namespaces = await innermostNamespaces(
      await DocumentationPage({ params }),
      (element) => element.type === MethodologyDocument
    );

    expect(namespaces).toContain("methodology");
  });
});

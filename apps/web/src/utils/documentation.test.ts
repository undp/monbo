import { readFile } from "fs/promises";
import path from "path";
import type { Root, RootContent } from "mdast";
import remarkDirective from "remark-directive";
import remarkParse from "remark-parse";
import { unified } from "unified";
import { describe, expect, it } from "vitest";
import { setRuntimeConfig } from "@/config/runtime";
import {
  DOCUMENTATION_PLACEHOLDERS,
  DOCUMENTATION_SECTIONS,
  fillDocumentationPlaceholders,
  findPlaceholders,
  sectionTitle,
} from "./documentation";
import { readDocumentation } from "./documentationContent";
import { DOCUMENTATION_BLOCKS } from "./remarkDocumentationBlocks";
import { makeRuntimeConfig } from "@/test/factories";

const TEXT =
  "Overlap above {{overlapThreshold}}; deforestation above {{deforestationThreshold}}.";

describe("fillDocumentationPlaceholders", () => {
  it("writes the thresholds as percentages in Spanish and English", () => {
    setRuntimeConfig(makeRuntimeConfig({
      overlapThresholdPercentage: 1,
      deforestationThresholdPercentage: 2,
    }));

    expect(fillDocumentationPlaceholders(TEXT, "es")).toBe(
      "Overlap above 1%; deforestation above 2%."
    );
    expect(fillDocumentationPlaceholders(TEXT, "en")).toBe(
      "Overlap above 1%; deforestation above 2%."
    );
  });

  it("keeps the threshold's decimals", () => {
    setRuntimeConfig(makeRuntimeConfig({
      overlapThresholdPercentage: 0.25,
      deforestationThresholdPercentage: 0.5,
    }));

    expect(fillDocumentationPlaceholders(TEXT, "es")).toBe(
      "Overlap above 0,25%; deforestation above 0,5%."
    );
    expect(fillDocumentationPlaceholders(TEXT, "en")).toBe(
      "Overlap above 0.25%; deforestation above 0.5%."
    );
  });

  it("writes a threshold of 0 as 0%", () => {
    setRuntimeConfig(makeRuntimeConfig({
      overlapThresholdPercentage: 0,
      deforestationThresholdPercentage: 0,
    }));

    expect(fillDocumentationPlaceholders(TEXT, "es")).toBe(
      "Overlap above 0%; deforestation above 0%."
    );
  });

  it("leaves an unknown placeholder as written", () => {
    setRuntimeConfig(makeRuntimeConfig({
      overlapThresholdPercentage: 1,
      deforestationThresholdPercentage: 2,
    }));

    expect(fillDocumentationPlaceholders("{{foo}} and {{overlapThreshold}}", "en")).toBe(
      "{{foo}} and 1%"
    );
  });

  it("returns text with no placeholders unchanged", () => {
    expect(fillDocumentationPlaceholders("No numbers *here*.", "es")).toBe(
      "No numbers *here*."
    );
  });
});

describe("sectionTitle", () => {
  it("is the first heading", () => {
    expect(sectionTitle("## Farm area\n\nText\n\n### Points")).toBe("Farm area");
  });

  it("is empty without a heading", () => {
    expect(sectionTitle("Just text")).toBe("");
  });
});

describe("documentation content", () => {
  it("has the methodology's sections, in the mockup's order", () => {
    expect(DOCUMENTATION_SECTIONS).toEqual([
      "calculation",
      "categories",
      "layers",
      "limits",
      "upload",
      "validation",
      "area",
    ]);
  });

  it("has the same sections in both languages, none empty", async () => {
    for (const locale of ["es", "en"]) {
      const content = await readDocumentation(locale);
      expect(Object.keys(content).sort()).toEqual([...DOCUMENTATION_SECTIONS].sort());
      for (const section of DOCUMENTATION_SECTIONS) {
        expect(content[section].trim()).not.toBe("");
        expect(sectionTitle(content[section]), section).not.toBe("");
      }
    }
  });

  it("calls the unit \"parcela\" in the Spanish sections, never \"finca\"", async () => {
    const es = await readDocumentation("es");

    for (const section of DOCUMENTATION_SECTIONS) {
      expect(es[section], section).not.toMatch(/\bfincas?\b/i);
    }
  });

  it("uses the same known placeholders in both languages", async () => {
    const es = await readDocumentation("es");
    const en = await readDocumentation("en");

    for (const section of DOCUMENTATION_SECTIONS) {
      const esPlaceholders = findPlaceholders(es[section]);
      expect(findPlaceholders(en[section]), section).toEqual(esPlaceholders);
      for (const placeholder of esPlaceholders) {
        expect(DOCUMENTATION_PLACEHOLDERS, placeholder).toContain(placeholder);
      }
    }
  });

  it("states each threshold through its placeholder", async () => {
    const es = await readDocumentation("es");

    expect(findPlaceholders(es.validation)).toContain("overlapThreshold");
    expect(findPlaceholders(es.calculation)).toContain("deforestationThreshold");
    expect(findPlaceholders(es.categories)).toContain("deforestationThreshold");
  });

  it("keeps the Spanish text within 1,400 words with every detail closed", async () => {
    const es = await readDocumentation("es");
    const words = DOCUMENTATION_SECTIONS.reduce(
      (total, section) => total + countVisibleWords(es[section]),
      0
    );

    expect(words).toBeGreaterThan(0);
    expect(words).toBeLessThanOrEqual(1400);
  });

  it.each([
    ["es", "No evaluable"],
    ["en", "Not assessable"],
  ] as const)("explains a farm smaller than a pixel in %s", async (locale, label) => {
    const { calculation } = await readDocumentation(locale);

    expect(calculation).toContain(label);
    expect(calculation).toContain("900 m²");
  });

  it("lists a polygon with holes as invalid and doesn't accept holes on upload", async () => {
    const cases = [
      { locale: "es", invalid: "Polígono con huecos", accepted: "con o sin" },
      { locale: "en", invalid: "Polygon with holes", accepted: "with or without" },
    ];
    for (const { locale, invalid, accepted } of cases) {
      const content = await readDocumentation(locale);
      expect(content.validation, locale).toContain(invalid);
      expect(content.upload, locale).not.toContain(accepted);
    }
  });
});

type ContainerDirective = Extract<RootContent, { type: "containerDirective" }>;

/** Every container directive of a Markdown text, nested ones included. */
const containerDirectives = (markdown: string) => {
  const found: ContainerDirective[] = [];
  const visit = (node: Root | RootContent) => {
    if (node.type === "containerDirective") found.push(node);
    if ("children" in node) node.children.forEach(visit);
  };
  const tree = unified().use(remarkParse).use(remarkDirective).parse(markdown);
  visit(tree);
  return { tree, found };
};

/**
 * The words a reader sees with every "More detail" block closed: the text outside
 * those blocks and outside the fenced formulas.
 */
const visibleText = (markdown: string) => {
  const texts: string[] = [];
  const visit = (node: Root | RootContent) => {
    if (node.type === "containerDirective" && node.name === "details") return;
    if (node.type === "code") return;
    if (node.type === "text" || node.type === "inlineCode") texts.push(node.value);
    if ("children" in node) node.children.forEach(visit);
  };
  visit(unified().use(remarkParse).use(remarkDirective).parse(markdown));
  return texts.join(" ");
};

const countVisibleWords = (markdown: string) =>
  visibleText(markdown).match(/[\p{L}\p{N}]+(?:[.,'’-][\p{L}\p{N}]+)*/gu)?.length ?? 0;

const label = (directive: ContainerDirective) => {
  const [first] = directive.children;
  return first?.type === "paragraph" && first.data?.directiveLabel
    ? first.children.map((child) => ("value" in child ? child.value : "")).join("")
    : "";
};

describe("the calculation section's percentage signs", () => {
  const detailsText = (markdown: string) => {
    const { found } = containerDirectives(markdown);
    const texts: string[] = [];
    const visit = (node: Root | RootContent) => {
      if (node.type === "text" || node.type === "inlineCode") texts.push(node.value);
      if ("children" in node) node.children.forEach(visit);
    };
    found.filter(({ name }) => name === "details").forEach(visit);
    return texts.join(" ");
  };

  it.each([
    ["es", ["< 0,1%", "> 99,9%", "< X%", "> X%", "0%"]],
    ["en", ["< 0.1%", "> 99.9%", "< X%", "> X%", "0%"]],
  ])("explains each sign inside a details block in %s", async (locale, signs) => {
    const { calculation } = await readDocumentation(locale);
    const text = detailsText(calculation);

    for (const sign of signs) expect(text, sign).toContain(sign);
  });
});

describe("documentation blocks", () => {
  it("uses only the summary and details blocks", async () => {
    for (const locale of ["es", "en"]) {
      const content = await readDocumentation(locale);
      for (const section of DOCUMENTATION_SECTIONS) {
        for (const directive of containerDirectives(content[section]).found) {
          expect(DOCUMENTATION_BLOCKS, `${locale}/${section}`).toContain(directive.name);
        }
      }
    }
  });

  it("starts each section with one summary, right below its heading", async () => {
    for (const locale of ["es", "en"]) {
      const content = await readDocumentation(locale);
      for (const section of DOCUMENTATION_SECTIONS) {
        const { tree, found } = containerDirectives(content[section]);
        const [heading, summary] = tree.children;
        expect(heading.type === "heading" && heading.depth, `${locale}/${section}`).toBe(2);
        expect(summary.type === "containerDirective" && summary.name).toBe("summary");
        expect(found.filter(({ name }) => name === "summary")).toHaveLength(1);
      }
    }
  });

  it("has the same labelled details blocks in both languages", async () => {
    const es = await readDocumentation("es");
    const en = await readDocumentation("en");

    for (const section of DOCUMENTATION_SECTIONS) {
      const details = (markdown: string) =>
        containerDirectives(markdown).found.filter(({ name }) => name === "details");
      const esDetails = details(es[section]);
      const enDetails = details(en[section]);
      expect(enDetails.length, section).toBe(esDetails.length);
      for (const directive of [...esDetails, ...enDetails]) {
        expect(label(directive).trim(), section).not.toBe("");
      }
    }
  });
});

describe("the upload section's data by country", () => {
  it.each([
    ["es", /dependen del país/, "OBLIGATORIO"],
    ["en", /depend on the country/, "MANDATORY"],
  ] as const)("says the required data depend on the country in %s", async (locale, claim, mandatory) => {
    const { upload } = await readDocumentation(locale);
    const details = containerDirectives(upload).found.filter(({ name }) => name === "details");
    const detailsText = details
      .map((block) => upload.slice(block.position!.start.offset, block.position!.end.offset))
      .join("\n");

    expect(visibleText(upload), locale).toMatch(claim);
    expect(detailsText, locale).toContain(mandatory);
    expect(detailsText, locale).toContain("1.200");
  });
});

describe("the request limits in the upload and validation sections", () => {
  const detailsText = (source: string) =>
    containerDirectives(source)
      .found.filter(({ name }) => name === "details")
      .map((block) => source.slice(block.position!.start.offset, block.position!.end.offset))
      .join("\n");

  it.each([
    ["es", ["5.000", "10.000 ha", "50.000", "50 km"]],
    ["en", ["5,000", "10,000 ha", "50,000", "50 km"]],
  ] as const)("states the upload limits inside the upload details in %s", async (locale, limits) => {
    const { upload } = await readDocumentation(locale);

    for (const limit of limits) {
      expect(detailsText(upload), `${locale} ${limit}`).toContain(limit);
    }
  });

  it.each([
    ["es", "repetidas"],
    ["en", "repeated"],
  ] as const)("tells a stopped validation to check for repeated farms in %s", async (locale, word) => {
    const { validation } = await readDocumentation(locale);
    const [first] = containerDirectives(validation).found.filter(({ name }) => name === "details");
    const block = validation.slice(first.position!.start.offset, first.position!.end.offset);

    expect(block, locale).toContain(word);
  });
});

describe("the categories section's detail on the raster's 0s and 1s", () => {
  it.each([
    ["es", "Más detalle: los 0 y 1 de la capa", ["píxeles 1", "píxeles 0", "sin dato", "N/D"]],
    ["en", "More detail: the layer's 0s and 1s", ["1-pixels", "0-pixels", "Nodata", "N/A"]],
  ] as const)("is labelled and complete in %s", async (locale, title, words) => {
    const { categories } = await readDocumentation(locale);
    const block = containerDirectives(categories).found.find(
      (directive) => directive.name === "details" && label(directive).trim() === title
    );

    expect(block, locale).toBeDefined();
    const text = categories.slice(block!.position!.start.offset, block!.position!.end.offset);
    for (const word of words) expect(text, `${locale}: ${word}`).toContain(word);
  });
});

describe("the documentation after the EUDR report", () => {
  const visibleText = (markdown: string) => {
    const texts: string[] = [];
    const visit = (node: Root | RootContent) => {
      if (node.type === "containerDirective" && node.name === "details") return;
      if (node.type === "text") texts.push(node.value);
      if ("children" in node) node.children.forEach(visit);
    };
    visit(unified().use(remarkParse).use(remarkDirective).parse(markdown));
    return texts.join(" ");
  };

  it.each([
    ["es", "operador"],
    ["en", "operator"],
  ] as const)("says what the report proves for the EUDR in %s", async (locale, operator) => {
    const { limits } = await readDocumentation(locale);

    expect(limits).toContain("2023/1115");
    expect(visibleText(limits)).toContain(operator);
    expect(containerDirectives(limits).found.some(({ name }) => name === "details")).toBe(
      true
    );
  });

  it("doesn't call an invalid polygon no data", async () => {
    const es = await readDocumentation("es");
    const en = await readDocumentation("en");

    expect(es.validation).not.toMatch(/inválida[^.]*N\/D/);
    expect(en.validation).not.toMatch(/invalid[^.]*N\/A/);
    expect(es.calculation).not.toContain("inválido o está vacío");
    expect(en.calculation).not.toContain("invalid or empty");
  });

  it.each([
    ["es", "Validación de polígonos"],
    ["en", "Polygon validation"],
  ] as const)("names every link to the validation section the same in %s", async (locale, name) => {
    const content = await readDocumentation(locale);

    for (const section of DOCUMENTATION_SECTIONS) {
      const links = [...content[section].matchAll(/\[([^\]]+)\]\(#validation\)/g)];
      for (const [, text] of links) expect(text, section).toBe(name);
    }
  });
});

/** A section's source with every "More detail" block removed, formulas included. */
const bodyOf = (markdown: string) =>
  containerDirectives(markdown)
    .found.filter(({ name }) => name === "details")
    .reduceRight(
      (text, { position }) =>
        text.slice(0, position!.start.offset) + text.slice(position!.end.offset),
      markdown
    );

const detailsNamed = (markdown: string, title: string) => {
  const block = containerDirectives(markdown).found.find(
    (directive) => directive.name === "details" && label(directive).trim() === title
  );
  return markdown.slice(block?.position?.start.offset, block?.position?.end.offset);
};

describe("the calculation section's worked example", () => {
  const CASES = [
    [
      "es",
      "% = superficie de la parcela que coincide con la capa ÷ superficie total de la parcela × 100",
      "2.100 de 10.000 m² = 21%",
      "Más detalle: cómo se mide la superficie de cada trozo",
    ],
    [
      "en",
      "% = area of the farm that coincides with the layer ÷ total area of the farm × 100",
      "2,100 of 10,000 m² = 21%",
      "More detail: how the area of each piece is measured",
    ],
  ] as const;

  it.each(CASES)("adds up the three areas in %s", async (locale, formula, share) => {
    const body = bodyOf((await readDocumentation(locale)).calculation);

    expect(body).toContain(formula);
    expect(body).toContain("/images/documentation/farm_percentage_example.svg");
    expect(body).toContain("900 + 900 + 300 = ");
    expect(body).toContain(share);
    expect(body).not.toContain("(2 × 900");
  });

  it.each(CASES)("keeps Gauss's formula in one detail in %s", async (locale, _formula, _share, title) => {
    const { calculation } = await readDocumentation(locale);
    const body = bodyOf(calculation);
    const detail = detailsNamed(calculation, title);

    for (const gauss of ["Gauss", "loss_pixel_partial.svg", "gauss_area_formula.svg"]) {
      expect(body, gauss).not.toContain(gauss);
      expect(detail, gauss).toContain(gauss);
    }
    expect(detail).toContain("A = ½ · | Σ (xᵢ · yᵢ₊₁ − xᵢ₊₁ · yᵢ) |");
    expect(detail).toContain("A = ½ · 600 = 300 m²");
  });

  it("draws the example to scale, without coordinates", async () => {
    const svg = await readFile(
      path.join(process.cwd(), "public/images/documentation/farm_percentage_example.svg"),
      "utf-8"
    );
    const drawing = new DOMParser().parseFromString(svg, "image/svg+xml");
    const squareMetres = (id: string) => {
      const points = drawing
        .getElementById(id)!
        .getAttribute("points")!
        .split(" ")
        .map((point) => point.split(",").map(Number));
      const twice = points.reduce((sum, [x, y], i) => {
        const [nextX, nextY] = points[(i + 1) % points.length];
        return sum + x * nextY - nextX * y;
      }, 0);
      return Math.abs(twice) / 2;
    };

    expect(squareMetres("farm")).toBe(10000);
    expect(squareMetres("pixel-1")).toBe(900);
    expect(squareMetres("pixel-2")).toBe(900);
    expect(squareMetres("piece")).toBe(300);
    const labels = [...drawing.querySelectorAll("text")].map((text) => text.textContent);
    expect(labels.sort()).toEqual(["1 ha", "30 m", "300 m²", "900 m²", "900 m²"]);
  });
});

describe("the unit's name in the calculation and area sections", () => {
  it.each([
    ["es", /polígono/i],
    ["en", /polygon/i],
  ] as const)("never calls the unit a polygon in %s", async (locale, polygon) => {
    const { calculation, area } = await readDocumentation(locale);
    const summaryOf = (markdown: string) => {
      const { position } = containerDirectives(markdown).found.find(
        ({ name }) => name === "summary"
      )!;
      return markdown.slice(position!.start.offset, position!.end.offset);
    };
    const formulas = bodyOf(calculation).match(/```[\s\S]*?```/g)!;
    const headings = area.match(/^#+ .+$/gm)!;

    for (const text of [summaryOf(calculation), ...formulas, summaryOf(area), ...headings]) {
      expect(text).not.toMatch(polygon);
    }
  });
});

describe("the date the EUDR articles were checked", () => {
  it.each([
    ["es", "es-CL"],
    ["en", "en-US"],
  ] as const)("is the linked version's in %s", async (locale, dateLocale) => {
    const { limits } = await readDocumentation(locale);
    const detail = containerDirectives(limits).found.find(({ name }) => name === "details")!;
    const [first] = detail.children.filter(
      (node) => !(node.type === "paragraph" && node.data?.directiveLabel)
    );
    const opening = limits.slice(first.position!.start.offset, first.position!.end.offset);
    const version = opening.match(/eli\/reg\/2023\/1115\/(\d{4}-\d{2}-\d{2})\)/)![1];
    const date = new Intl.DateTimeFormat(dateLocale, {
      dateStyle: "long",
      timeZone: "UTC",
    }).format(new Date(version));

    expect(opening).toContain(date);
  });
});

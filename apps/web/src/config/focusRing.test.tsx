import { readFileSync } from "node:fs";
import { relative } from "node:path";
import { render, screen } from "@testing-library/react";
import {
  Accordion,
  AccordionSummary,
  Button,
  Checkbox,
  Chip,
  CssBaseline,
  IconButton,
  Link,
  MenuItem,
  MenuList,
  Radio,
  Switch,
  Tab,
  Tabs,
  TextField,
  ToggleButton,
} from "@mui/material";
import { ThemeProvider } from "@mui/material/styles";
import { describe, expect, it } from "vitest";
import { contrastRatio } from "@/test/contrast";
import { focusByKeyboard } from "@/test/keyboardFocus";
import { SRC, sourceFiles } from "@/test/sourceFiles";
import { MONBO_COLORS } from "./colors";
import theme from "./theme";

const RING = "3px solid var(--monbo-focus-ring, #0d64a0)";

const renderThemed = (ui: React.ReactElement) =>
  render(<ThemeProvider theme={theme}>{ui}</ThemeProvider>);

const ringOf = (element: HTMLElement) => {
  const style = getComputedStyle(element);
  return { outline: style.outline, offset: style.outlineOffset };
};

const OUTSIDE = { outline: RING, offset: "2px" };
const INSIDE = { outline: RING, offset: "-3px" };

describe("keyboard focus ring on a control", () => {
  it.each([
    ["Button", <Button key="b">Guardar</Button>],
    ["IconButton", <IconButton key="i" aria-label="Guardar" />],
    ["clickable Chip", <Chip key="c" label="Guardar" onClick={() => {}} />],
    ["Link as a button", <Link key="l" component="button">Guardar</Link>],
  ])("draws a 3 px ring outside a %s", (_name, control) => {
    renderThemed(control);
    const element = screen.getByRole("button");
    focusByKeyboard(element);
    expect(ringOf(element)).toEqual(OUTSIDE);
  });

  it("keeps the ring on a control that sets its own outline", () => {
    renderThemed(<IconButton aria-label="Color" sx={{ outline: "none" }} />);
    const element = screen.getByRole("button");
    focusByKeyboard(element);
    expect(ringOf(element)).toEqual(OUTSIDE);
  });

  it.each([
    ["MenuItem", () => <MenuList><MenuItem>Uno</MenuItem></MenuList>, "menuitem"],
    ["Tab", () => <Tabs value={0}><Tab label="Uno" /></Tabs>, "tab"],
    [
      "AccordionSummary",
      () => (
        <Accordion>
          <AccordionSummary>Uno</AccordionSummary>
        </Accordion>
      ),
      "button",
    ],
    ["ToggleButton", () => <ToggleButton value="a">Uno</ToggleButton>, "button"],
  ])("draws it inside a %s", (_name, control, role) => {
    renderThemed(control());
    const element = screen.getByRole(role);
    focusByKeyboard(element);
    expect(ringOf(element)).toEqual(INSIDE);
  });

  it.each([
    ["Checkbox", <Checkbox key="c" />, "checkbox"],
    ["Radio", <Radio key="r" />, "radio"],
    ["Switch", <Switch key="s" />, "switch"],
  ])("draws it inside a %s, on the input's parent", (_name, control, role) => {
    renderThemed(control);
    const input = screen.getByRole(role);
    focusByKeyboard(input);
    expect(ringOf(input.parentElement as HTMLElement)).toEqual(INSIDE);
  });

  it("leaves a text field's border as its focus", () => {
    renderThemed(<TextField label="Nombre" />);
    const input = screen.getByLabelText("Nombre");
    focusByKeyboard(input);
    expect(ringOf(input).outline).not.toContain("3px solid");
  });
});

describe("keyboard focus ring in the global styles", () => {
  const baselineRules = () => {
    renderThemed(<CssBaseline />);
    return [...document.querySelectorAll("style")]
      .map((style) => style.textContent ?? "")
      .join("");
  };

  it("covers links, buttons, summaries and tabindex 0", () => {
    const css = baselineRules();
    for (const selector of [
      "a:focus-visible",
      "button:focus-visible",
      "summary:focus-visible",
      ':where([tabindex="0"]):focus-visible',
    ]) {
      expect(css, selector).toContain(selector);
    }
    expect(css).toContain("3px solid var(--monbo-focus-ring");
  });

  it("gives no ring to a bare :focus", () => {
    const rules = baselineRules()
      .split("}")
      .filter((rule) => /:focus(?!-)/.test(rule) && rule.includes("--monbo-focus-ring"));
    expect(rules).toEqual([]);
  });
});

describe("focus ring contrast", () => {
  it("keeps blue at 3:1 on the light surfaces", () => {
    const { landing } = theme.palette;
    for (const background of ["#ffffff", landing.background, landing.blueTint, landing.mint]) {
      expect(contrastRatio(MONBO_COLORS.blue, background), background).toBeGreaterThanOrEqual(3);
    }
  });

  it("keeps white at 3:1 on the dark surfaces", () => {
    const { landing } = theme.palette;
    for (const background of [landing.navy, landing.navyForest, landing.forest]) {
      expect(contrastRatio("#ffffff", background), background).toBeGreaterThanOrEqual(3);
    }
  });
});

describe("no component draws its own outline", () => {
  const withSource = () =>
    sourceFiles(SRC).map((file) => ({
      path: relative(SRC, file),
      source: readFileSync(file, "utf8"),
    }));

  it("has no literal outline outside the shared ring", () => {
    const own = withSource()
      .filter(({ path, source }) => path !== "config/focusRing.ts" && /\boutline:\s*["'`](?!none|0)/.test(source))
      .map(({ path }) => path);
    expect(own).toEqual([]);
  });

  it("removes an outline only on the start page's stretched step button", () => {
    const removed = withSource()
      .filter(({ source }) => /\boutline:\s*(?:["'`](?:none|0)["'`]|0\b)/.test(source))
      .map(({ path }) => path);
    expect(removed).toEqual(["components/page/landing/StepCard.tsx"]);
  });
});

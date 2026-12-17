/** The injected CSS rules that name an element's emotion `css-*` class. jsdom skips
 * media rules in `getComputedStyle`, so tests read the raw `<style>` text. */
export const rulesOf = (element: Element): string => {
  const cls = [...element.classList].find((name) => name.startsWith("css-"));
  if (!cls) return "";
  return [...document.querySelectorAll("style")]
    .map((style) => style.textContent ?? "")
    .join("")
    .split("}")
    .filter((rule) => rule.includes(`.${cls}`))
    .join("}");
};

/** The `[duration, delay]` pairs, in seconds, of every `animation` shorthand in `rules`. */
export const animationTimings = (rules: string): [number, number][] =>
  [...rules.matchAll(/animation:[\w-]+ ([\d.]+)s [\w-]+ ([\d.]+)s/g)].map(
    (match) => [Number(match[1]), Number(match[2])]
  );
